import { describe, expect, it } from "vitest";
import type { PlanItem } from "@/api/types";
import { cardBreakdown, fixedTotal, groupPlan, roleOf } from "@/lib/planGroups";

// 금액은 모두 테스트용 가짜 값이다.
const item = (o: Partial<PlanItem> & { title: string; amount: number }): PlanItem => ({ date: "2026-12-15", kind: "info", repeat: "monthly", ...o });
const items: PlanItem[] = [
  item({ title: "A카드 대금", amount: -300_000, kind: "expense" }),
  item({ title: "B카드 대금", amount: -50_000, kind: "expense", repeat: null }),
  item({ title: "A 할부", amount: 100_000, layer: "fixed", parent: "A카드 대금" }),
  item({ title: "A 구독", amount: 20_000, layer: "fixed", in_card: true }),
  item({ title: "보험료", amount: -60_000, kind: "expense", date: "2026-12-20" }),
  item({ title: "원리금", amount: 200_000, layer: "loan" }),
  item({ title: "용돈", amount: 500_000, kind: "income" }),
  item({ title: "떠도는 할부", amount: 7_000, layer: "fixed", parent: "없는 카드" }),
];

describe("planGroups", () => {
  it("역할을 나눈다", () => {
    expect(items.map(roleOf)).toEqual(["card", "card", "child", "child", "fixed", "loan", "income", "child"]);
  });
  it("카드대금 아래에 자식을 묶고, 부모가 없는 자식은 따로 둔다", () => {
    const g = groupPlan(items);
    expect(g.cards.map((c) => [c.card.title, c.children.map((x) => x.title)])).toEqual([["A카드 대금", ["A 할부"]], ["B카드 대금", []]]);
    expect(g.orphans.map((x) => x.title).sort()).toEqual(["A 구독", "떠도는 할부"]);
    expect(g.fixed.map((x) => x.title)).toEqual(["보험료"]);
    expect(g.loan.length + g.income.length).toBe(2);
  });
  it("카드대금 = 자식 합 + 나머지, 고정비용 합은 카드대금을 더하지 않는다", () => {
    const g = groupPlan(items);
    expect(cardBreakdown(g.cards[0]!.card, g.cards[0]!.children)).toEqual({ bill: 300_000, childrenTotal: 100_000, rest: 200_000, over: false });
    expect(cardBreakdown(g.cards[0]!.card, [item({ title: "큰 자식", amount: 400_000 })])).toMatchObject({ rest: 0, over: true });
    // 직접 60,000 + 자식 100,000 + 부모 없는 자식 20,000 + 7,000 (카드대금 300,000·50,000은 제외)
    expect(fixedTotal(g)).toBe(187_000);
  });
});
