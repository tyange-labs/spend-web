import type { Limit, Plan, Spend } from "@/api/types";
import { daysBetween, eachDay, type Period } from "@/lib/cycle";

/** spent_at(KST ISO)의 날짜 부분 */
export const dayOf = (s: Spend): string => s.spent_at.slice(0, 10);

/** 기간 안의 결제만(끝 날짜는 포함하지 않음) */
export const inPeriod = (spends: Spend[], p: Period): Spend[] =>
  spends.filter((s) => dayOf(s) >= p.start && dayOf(s) < p.endExclusive);

export const total = (spends: Spend[]): number => spends.reduce((sum, s) => sum + s.amount, 0);

export interface CategoryRow {
  category: string;
  used: number;
  /** 월 한도. 정해 두지 않았으면 null */
  limit: number | null;
}

/** 한도가 있는 카테고리를 먼저(한도 등록 순서), 한도 없이 쓴 카테고리를 뒤에. */
export function byCategory(spends: Spend[], limits: Limit[]): CategoryRow[] {
  const used = new Map<string, number>();
  for (const s of spends) used.set(s.category, (used.get(s.category) ?? 0) + s.amount);
  const rows: CategoryRow[] = limits.map((l) => ({ category: l.category, used: used.get(l.category) ?? 0, limit: l.monthly_limit }));
  for (const [category, u] of used) if (!limits.some((l) => l.category === category)) rows.push({ category, used: u, limit: null });
  return rows;
}

export interface DayRow {
  day: string; // YYYY-MM-DD
  amount: number;
}

/** 기간의 모든 날(오늘까지)을 0원 포함해서 채운 일별 합계 */
export function daily(spends: Spend[], p: Period, today: string): DayRow[] {
  const last = today < p.endExclusive ? today : p.endExclusive;
  const upto = daysBetween(p.start, last) + (today < p.endExclusive ? 1 : 0);
  const days = eachDay(p.start, p.endExclusive).slice(0, Math.max(0, upto));
  const sums = new Map<string, number>();
  for (const s of spends) sums.set(dayOf(s), (sums.get(dayOf(s)) ?? 0) + s.amount);
  return days.map((day) => ({ day, amount: sums.get(day) ?? 0 }));
}

/** 이번 주(월~) 합계. `weekStart` 이후 결제 */
export const weekTotal = (spends: Spend[], weekStart: string): number => total(spends.filter((s) => dayOf(s) >= weekStart));

/**
 * 이 기간에 쓸 수 있는 돈의 천장 = 남기는 금액 + 보유금 − (기간 안의 지출 일정).
 * 일정은 기간 안(start 이상, endExclusive 미만)의 `expense`만 센다.
 */
export function ceiling(plan: Plan, p: Period): number {
  const fixed = plan.items
    .filter((i) => i.kind === "expense" && i.date >= p.start && i.date < p.endExclusive)
    .reduce((sum, i) => sum + Math.abs(i.amount), 0);
  return plan.kept + plan.holding - fixed;
}

/** 앞으로 다가오는(오늘 이후) 일정을 날짜순으로 */
export const upcoming = (plan: Plan, today: string, count = 5) =>
  plan.items.filter((i) => i.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, count);
