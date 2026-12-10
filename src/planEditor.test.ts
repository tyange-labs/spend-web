import { describe, expect, it } from "vitest";
import type { Plan } from "@/api/types";
import { usePlanEditor } from "@/usePlanEditor";

// 금액은 모두 테스트용 가짜 값이다.
const plan = (): Plan => ({
  cycle_start_day: 10, allowance_target: 0, kept: 1000, holding: 0, period_start: "2026-12-10", period_end: "2027-01-09", balance_at: "2026-12-10T08:00:00+09:00",
  items: [
    { date: "2026-12-15", title: "A카드 대금", amount: -300_000, kind: "expense", repeat: "monthly" },
    { date: "2026-12-15", title: "A 할부", amount: 100_000, kind: "info", repeat: "monthly", layer: "fixed", parent: "A카드 대금" },
  ],
});

describe("usePlanEditor", () => {
  it("불러온 직후에는 바뀐 게 없고, 고치면 바뀐 것으로 본다", () => {
    const ed = usePlanEditor();
    ed.apply(plan());
    expect(ed.dirty.value).toBe(false);
    ed.plan.value.items[1]!.amount = 90_000;
    expect(ed.dirty.value).toBe(true);
  });
  it("카드대금 이름을 바꾸면 자식이 따라가고, 카드대금을 지우면 자식의 부모가 풀린다", () => {
    const ed = usePlanEditor();
    ed.apply(plan());
    const card = ed.plan.value.items[0]!;
    ed.rename(card, "B카드 대금");
    expect(ed.plan.value.items[1]!.parent).toBe("B카드 대금");
    ed.remove(ed.plan.value.items[0]!);
    expect(ed.plan.value.items).toHaveLength(1);
    expect(ed.plan.value.items[0]!.parent).toBeNull();
  });
  it("항목 추가는 그 항목(참조)을 돌려준다", () => {
    const ed = usePlanEditor();
    ed.apply(plan());
    const item = ed.add({ title: "새 항목", amount: 5, kind: "info" });
    expect(ed.plan.value.items.at(-1)).toBe(item);
    expect(ed.dirty.value).toBe(true);
  });
});
