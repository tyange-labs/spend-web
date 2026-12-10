import type { RecommendationItem } from "@/api/types";

/** 입력칸 문자열을 원 단위 정수로. 비었으면 null(한도 없음), 숫자가 아니거나 0 이하면 undefined(잘못된 값). */
export function parseLimit(text: string): number | null | undefined {
  const t = text.trim().replace(/[,원\s]/g, "");
  if (t === "") return null;
  if (!/^\d+$/.test(t)) return undefined;
  const n = Number(t);
  return n > 0 ? n : undefined;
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

/**
 * 기간 끝 예상 잔액 = (일정 기준 끝 잔액) − 센 뒤 이미 쓴 돈 − 앞으로 쓸 변동 예산.
 * 앞으로 쓸 변동 예산 = 예산 합 − 이미 쓴 돈(넘게 썼으면 0). 센 뒤 쓴 돈은 현금에서도 빠지므로 한 번 더 뺀다 — 빠뜨리면 그만큼 높게 나온다.
 * `scheduleEnd`는 센 금액 + 예정 수입 − 예정 지출(변동 소비 제외).
 */
export function projectedEndBalance(scheduleEnd: number, needed: number, spentSince: number): number {
  return scheduleEnd - spentSince - Math.max(0, needed - spentSince);
}
