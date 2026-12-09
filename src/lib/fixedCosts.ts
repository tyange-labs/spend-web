import type { Plan } from "@/api/types";
import { occurrences } from "@/lib/aggregate";
import { layerOfItem } from "@/lib/calendar";
import { cycleOf, type Period } from "@/lib/cycle";

export interface FixedCosts {
  /** 다음 주기(현재 주기 다음) */
  period: Period;
  /** 같은 이름은 합친 (이름, 금액) — 큰 금액 순 */
  items: { title: string; amount: number }[];
  /** 상세: 이 주기의 결제일(YYYY-MM-DD) 순 */
  rows: { date: string; title: string; amount: number }[];
  total: number;
}

/** 다음 월급 주기에 나가는 고정비용의 합. 원리금(대출)은 출납 체크리스트에서 따로 다루므로 뺀다(2026-12-09 사용자 요청). 카드대금은 지난 소비의 결제라서 뺀다. 예산 입력에는 영향이 없다. */
export function nextCycleFixedCosts(plan: Plan | null, now: Date): FixedCosts {
  const period = cycleOf(new Date(`${cycleOf(now, plan?.cycle_start_day ?? 10).endExclusive}T12:00:00+09:00`), plan?.cycle_start_day ?? 10);
  const byTitle = new Map<string, number>();
  const rows: FixedCosts["rows"] = [];
  if (plan) {
    for (const o of occurrences(plan, period.start, period.endExclusive)) {
      const layer = layerOfItem(o);
      if (layer !== "fixed") continue;
      byTitle.set(o.title, (byTitle.get(o.title) ?? 0) + o.face);
      rows.push({ date: o.date, title: o.title, amount: o.face });
    }
  }
  const items = [...byTitle].map(([title, amount]) => ({ title, amount })).sort((a, b) => b.amount - a.amount);
  return { period, items, rows, total: items.reduce((s, i) => s + i.amount, 0) };
}

const CATEGORY_RULES: [string, RegExp][] = [
  ["할부", /할부/],
  ["보험료", /보험/],
  ["구독 비용", /구독|멤버십|iCloud|1Password|AWS|넷플릭스|유튜브|Spotify|ChatGPT|Claude/i],
  ["통신비", /통신|KT|SKT|LGU/i],
  ["공과금", /전기|가스|수도|관리비/],
];

/** 고정비용 이름을 큰 분류로: 할부·보험료·구독 비용·통신비·공과금, 어디에도 안 맞으면 기타. */
export function fixedCategoryOf(title: string): string {
  return CATEGORY_RULES.find(([, re]) => re.test(title))?.[0] ?? "기타";
}

/** 라벨용: 분류별로 합쳐 금액이 큰 순으로 `+`로 잇는다. 어디에도 안 맞는 `기타`는 라벨에서 뺀다(합계에는 들어간다). */
export function fixedLabelNames(items: { title: string; amount: number }[]): string {
  const merged = new Map<string, number>();
  for (const i of items) merged.set(fixedCategoryOf(i.title), (merged.get(fixedCategoryOf(i.title)) ?? 0) + i.amount);
  return [...merged].filter(([c]) => c !== "기타").sort((a, b) => b[1] - a[1]).map(([c]) => c).join(" + ");
}
