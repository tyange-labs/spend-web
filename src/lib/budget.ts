import type { RecommendationItem } from "@/api/types";

/** 입력칸 문자열을 원 단위 정수로. 비었거나 0이면 null(한도 없음), 숫자가 아니면 undefined(잘못된 값). */
export function parseLimit(text: string): number | null | undefined {
  const t = text.trim().replace(/[,원\s]/g, "");
  if (t === "") return null;
  if (!/^\d+$/.test(t)) return undefined;
  const n = Number(t);
  return n > 0 ? n : null;
}

/** 입력과 지금 한도가 다른 카테고리만 저장 대상으로. 잘못된 값이 하나라도 있으면 그 카테고리 이름을 돌려준다. */
export function budgetChanges(items: RecommendationItem[], inputs: Record<string, string>): { changes: { category: string; monthly_limit: number | null }[]; invalid: string | null } {
  const changes: { category: string; monthly_limit: number | null }[] = [];
  for (const it of items) {
    const raw = inputs[it.category];
    if (raw === undefined) continue;
    const v = parseLimit(raw);
    if (v === undefined) return { changes: [], invalid: it.category };
    if (v !== it.current_limit) changes.push({ category: it.category, monthly_limit: v });
  }
  return { changes, invalid: null };
}

/** 추천 금액이 있는 카테고리만 추천으로 채운다(나머지 입력은 그대로). */
export function fillSuggested(items: RecommendationItem[], inputs: Record<string, string>): Record<string, string> {
  const out = { ...inputs };
  for (const it of items) if (it.suggested > 0) out[it.category] = String(it.suggested);
  return out;
}

export interface BudgetTotals {
  /** 입력칸(예산안)에 적힌 금액의 합 — 비었거나 잘못된 칸은 0 */
  needed: number;
  /** 추천 금액의 합 */
  suggested: number;
  /** 지금 저장된 한도의 합 */
  saved: number;
}

/** 카테고리별 월 예산을 모두 더한 값. `needed`가 화면의 "필요 예상 예산"이다. */
export function budgetTotals(items: RecommendationItem[], inputs: Record<string, string>): BudgetTotals {
  let needed = 0, suggested = 0, saved = 0;
  for (const it of items) {
    needed += parseLimit(inputs[it.category] ?? "") ?? 0;
    suggested += it.suggested;
    saved += it.current_limit ?? 0;
  }
  return { needed, suggested, saved };
}

// ── 필수 보호 + 재량 한 숫자 (서버 `spend::spendable_from`과 같은 규칙) ──
/** 서버가 알려 주기 전/없을 때의 기본값. 서버(`ESSENTIAL_CATEGORIES`)가 정본이다. */
export const ESSENTIAL_DEFAULT = ["의료", "배달", "카페", "구독", "교통", "예비비"];
/** 입력 칸 맵에서 재량 한 숫자의 키(카테고리 이름과 겹치지 않는다). */
export const FLEX_KEY = "재량";

export const isEssential = (category: string, essential: readonly string[]): boolean => essential.includes(category);

/** 결제 목록을 카테고리별 합계로(취소·환불은 음수로 합쳐진다). */
export function spentByCategory(spends: { category: string; amount: number }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of spends) out[s.category] = (out[s.category] ?? 0) + s.amount;
  return out;
}

/** 필수 카테고리 남은 한도의 합 = Σ max(0, 한도 − 이번 주기 지출). 넘겨 쓴 만큼은 다른 데서 메우지 않는다. 한도 없는 카테고리는 0. */
export function essentialLeft(rows: RecommendationItem[], inputs: Record<string, string>, spent: Record<string, number>, essential: readonly string[]): number {
  let sum = 0;
  for (const it of rows) {
    if (!isEssential(it.category, essential)) continue;
    const limit = parseLimit(inputs[it.category] ?? "");
    if (limit) sum += Math.max(0, limit - (spent[it.category] ?? 0));
  }
  return sum;
}

/** 이번 주기에 쓴 재량 = 필수가 아닌 모든 카테고리의 합(미분류 포함). */
export function flexSpent(spent: Record<string, number>, essential: readonly string[]): number {
  return Object.entries(spent).filter(([c]) => !isEssential(c, essential)).reduce((a, [, v]) => a + v, 0);
}

/** 재량 남은 한도 = max(0, 재량 한 숫자 − 쓴 재량). 한 숫자가 없으면 0(정해 둔 한도가 없다). */
export function flexLeft(flex: number | null, spent: Record<string, number>, essential: readonly string[]): number {
  return flex ? Math.max(0, flex - flexSpent(spent, essential)) : 0;
}

/**
 * 기간 끝 예상 잔액 = (일정 기준 끝 잔액) − 센 뒤 이미 쓴 돈 − 필수 남은 한도 − 재량 남은 한도.
 * 센 뒤 쓴 돈은 현금에서도 빠지므로 한 번 더 뺀다. 카테고리를 넘겨 쓴 초과분은 다른 한도가 메우지 않는다(남은 한도는 0 아래로 안 내려간다).
 * `scheduleEnd`는 센 금액 + 예정 수입 − 예정 지출(변동 소비 제외).
 */
export function projectedEndBalance(scheduleEnd: number, spentSince: number, essentialLeftValue: number, flexLeftValue: number): number {
  return scheduleEnd - spentSince - essentialLeftValue - flexLeftValue;
}
