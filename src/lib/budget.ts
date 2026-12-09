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
