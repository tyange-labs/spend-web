import type { PlanItem } from "@/api/types";
import { layerOfItem } from "@/lib/calendar";

/** 계획 항목이 예산 화면에서 어디에 속하는지. */
export type PlanRole = "income" | "card" | "child" | "fixed" | "loan";

export const isChild = (item: PlanItem): boolean => !!item.parent?.trim() || item.in_card === true;

export function roleOf(item: PlanItem): PlanRole {
  if (isChild(item)) return "child";
  return layerOfItem(item);
}

export interface PlanGroups {
  income: PlanItem[];
  /** 카드대금과 그 안에 포함된 항목(자식) */
  cards: { card: PlanItem; children: PlanItem[] }[];
  /** 카드대금 밖의 고정비용(통장에서 직접 나가는 것 등) */
  fixed: PlanItem[];
  loan: PlanItem[];
  /** 부모를 못 찾은 자식(`in_card`만 켜져 있거나 부모가 지워진 것) */
  orphans: PlanItem[];
}

const byDate = (a: PlanItem, b: PlanItem) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title);

/** 같은 항목 객체(참조)를 그대로 돌려줘서 화면이 바로 고칠 수 있다. */
export function groupPlan(items: PlanItem[]): PlanGroups {
  const g: PlanGroups = { income: [], cards: [], fixed: [], loan: [], orphans: [] };
  const cards = items.filter((i) => roleOf(i) === "card").sort(byDate);
  g.cards = cards.map((card) => ({ card, children: [] }));
  for (const i of items) {
    const role = roleOf(i);
    if (role === "income") g.income.push(i);
    else if (role === "fixed") g.fixed.push(i);
    else if (role === "loan") g.loan.push(i);
    else if (role === "child") {
      const parent = i.parent?.trim();
      const slot = parent ? g.cards.find((c) => c.card.title === parent) : undefined;
      if (slot) slot.children.push(i);
      else g.orphans.push(i);
    }
  }
  for (const k of ["income", "fixed", "loan", "orphans"] as const) g[k].sort(byDate);
  for (const c of g.cards) c.children.sort(byDate);
  return g;
}

export interface CardBreakdown {
  bill: number;
  childrenTotal: number;
  /** 카드대금에서 자식 합을 뺀 나머지(변동 사용분). 자식 합이 더 크면 0 */
  rest: number;
  /** 자식 합이 청구액보다 큰 경우(금액을 다시 확인해야 한다) */
  over: boolean;
}

/** 카드대금 = 자식 합 + 나머지. 금액은 모두 부호 없는 값이다. */
export function cardBreakdown(card: PlanItem, children: PlanItem[]): CardBreakdown {
  const bill = Math.abs(card.amount);
  const childrenTotal = children.reduce((s, c) => s + Math.abs(c.amount), 0);
  return { bill, childrenTotal, rest: Math.max(0, bill - childrenTotal), over: childrenTotal > bill };
}

/** 고정비용 합계 = 카드대금 밖의 고정비용 + 모든 자식. 카드대금 자체는 더하지 않는다(자식이 이미 그 안에 있다). */
export function fixedTotal(g: PlanGroups): number {
  return g.fixed.reduce((s, i) => s + Math.abs(i.amount), 0) + g.cards.reduce((s, c) => s + c.children.reduce((a, i) => a + Math.abs(i.amount), 0), 0) + g.orphans.reduce((s, i) => s + Math.abs(i.amount), 0);
}
