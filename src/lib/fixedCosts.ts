import type { Plan } from "@/api/types";
import { occurrences } from "@/lib/aggregate";
import { layerOfItem } from "@/lib/calendar";
import { cycleOf, type Period } from "@/lib/cycle";

export interface FixedCosts {
  /** 다음 주기(현재 주기 다음) */
  period: Period;
  /** 같은 이름은 합친 (이름, 금액) — 큰 금액 순 */
  items: { title: string; amount: number }[];
  total: number;
}

/** 다음 월급 주기에 나가는 원리금·고정비용의 합. 카드대금은 지난 소비의 결제라서 뺀다. 예산 입력에는 영향이 없다. */
export function nextCycleFixedCosts(plan: Plan | null, now: Date): FixedCosts {
  const period = cycleOf(new Date(`${cycleOf(now, plan?.cycle_start_day ?? 10).endExclusive}T12:00:00+09:00`), plan?.cycle_start_day ?? 10);
  const byTitle = new Map<string, number>();
  if (plan) {
    for (const o of occurrences(plan, period.start, period.endExclusive)) {
      const layer = layerOfItem(o);
      if (layer !== "loan" && layer !== "fixed") continue;
      byTitle.set(o.title, (byTitle.get(o.title) ?? 0) + o.face);
    }
  }
  const items = [...byTitle].map(([title, amount]) => ({ title, amount })).sort((a, b) => b.amount - a.amount);
  return { period, items, total: items.reduce((s, i) => s + i.amount, 0) };
}

/** 이름에서 괄호 속 부연과 ①② 같은 번호를 걷는다("A은행 원리금 ① (메모)" → "A은행 원리금"). */
const plainTitle = (t: string): string => t.replace(/\s*[(（][^)）]*[)）]/g, "").replace(/[①-⑳]/g, "").replace(/\s+/g, " ").trim() || t;

/** 라벨용: 이름을 단순화해 합치고 금액이 큰 순으로 `max`개만. 모두 보이지 않으면 뒤에 "등". */
export function fixedLabelNames(items: { title: string; amount: number }[], max = 4): string {
  const merged = new Map<string, number>();
  for (const i of items) merged.set(plainTitle(i.title), (merged.get(plainTitle(i.title)) ?? 0) + i.amount);
  const top = [...merged].sort((a, b) => b[1] - a[1]);
  return top.slice(0, max).map(([t]) => t).join(" + ") + (top.length > max ? " 등" : "");
}
