import { describe, expect, it } from "vitest";
import type { Plan } from "@/api/types";
import { fixedLabelNames, nextCycleFixedCosts } from "@/lib/fixedCosts";

// 금액은 모두 테스트용 가짜 값이다.
const plan: Plan = {
  cycle_start_day: 10, allowance_target: 0, kept: 0, holding: 0,
  items: [
    { date: "2026-12-10", title: "월급", amount: 1_000_000, kind: "income", repeat: "monthly" },
    { date: "2026-12-12", title: "대출 원리금", amount: 300_000, kind: "info", repeat: "monthly" },
    { date: "2026-12-21", title: "보험료", amount: 60_000, kind: "expense", repeat: "monthly" },
    { date: "2026-12-15", title: "A카드 대금", amount: 500_000, kind: "expense", repeat: "monthly" },
    { date: "2027-01-20", title: "한 번만", amount: 7_000, kind: "expense" },
    { date: "2026-12-20", title: "이번 주기만", amount: 9_000, kind: "expense" },
  ],
};

describe("다음 주기 고정비용", () => {
  it("오늘이 주기 마지막 날이면 바로 다음 주기를 본다", () => {
    const r = nextCycleFixedCosts(plan, new Date("2026-12-09T12:00:00+09:00"));
    expect(r.period.start).toBe("2026-12-10");
    expect(r.items).toEqual([{ title: "대출 원리금", amount: 300_000 }, { title: "보험료", amount: 60_000 }, { title: "이번 주기만", amount: 9_000 }]);
    expect(r.total).toBe(369_000);
  });
  it("주기 중간이면 그 다음 주기(다음 달)를 본다. 카드대금·수입은 빼고 한 번뿐인 일정은 그 주기에 있을 때만 센다", () => {
    const r = nextCycleFixedCosts(plan, new Date("2026-12-20T12:00:00+09:00"));
    expect(r.period.start).toBe("2027-01-10");
    expect(r.items.map((i) => i.title)).toEqual(["대출 원리금", "보험료", "한 번만"]);
    expect(r.total).toBe(367_000);
  });
  it("계획이 없으면 0", () => {
    expect(nextCycleFixedCosts(null, new Date("2026-12-09T12:00:00+09:00")).total).toBe(0);
  });
});

describe("고정비용 라벨", () => {
  it("괄호 부연·번호를 걷고 같은 이름은 합쳐 큰 순으로 4개까지, 더 있으면 '등'", () => {
    const items = [
      { title: "A은행 원리금 ① (메모)", amount: 400_000 }, { title: "A은행 원리금 ② (다른 메모)", amount: 100_000 },
      { title: "B 이자", amount: 300_000 }, { title: "보험료", amount: 60_000 }, { title: "통신요금", amount: 50_000 }, { title: "구독 (변동)", amount: 10_000 },
    ];
    expect(fixedLabelNames(items)).toBe("A은행 원리금 + B 이자 + 보험료 + 통신요금 등");
    expect(fixedLabelNames(items.slice(2, 4))).toBe("B 이자 + 보험료");
    expect(fixedLabelNames([])).toBe("");
  });
});
