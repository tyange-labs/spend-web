import { describe, expect, it } from "vitest";
import type { Plan } from "@/api/types";
import { fixedLabelNames, periodFixedCosts } from "@/lib/fixedCosts";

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

describe("주기 고정비용", () => {
  it("계획의 기간을 기준으로 센다. 원리금·카드대금·수입은 빼고 한 번뿐인 일정은 그 기간에 있을 때만 센다", () => {
    const p: Plan = { ...plan, period_start: "2026-12-10", period_end: "2027-01-09" };
    const r = periodFixedCosts(p, new Date("2026-12-20T12:00:00+09:00"));
    expect(r.period.start).toBe("2026-12-10");
    expect(r.items).toEqual([{ title: "보험료", amount: 60_000 }, { title: "이번 주기만", amount: 9_000 }]);
    expect(r.total).toBe(69_000);
    // 상세는 결제일 순
    expect(r.rows).toEqual([{ date: "2026-12-20", title: "이번 주기만", amount: 9_000 }, { date: "2026-12-21", title: "보험료", amount: 60_000 }]);
    // 다음 기간으로 옮기면 그 기간의 것
    const next = periodFixedCosts({ ...plan, period_start: "2027-01-10", period_end: "2027-02-09" }, new Date("2027-01-12T12:00:00+09:00"));
    expect(next.items.map((i) => i.title)).toEqual(["보험료", "한 번만"]);
    expect(next.total).toBe(67_000);
  });
  it("기간이 없으면 월급일 기준으로 오늘이 속한 주기", () => {
    const r = periodFixedCosts(plan, new Date("2026-12-20T12:00:00+09:00"));
    expect(r.period.start).toBe("2026-12-10");
  });
  it("계획이 없으면 0", () => {
    expect(periodFixedCosts(null, new Date("2026-12-09T12:00:00+09:00")).total).toBe(0);
  });
});

describe("고정비용 라벨", () => {
  it("이름을 큰 분류로 묶어 금액이 큰 순으로 잇고 기타는 뺀다", () => {
    const items = [
      { title: "C손해보험", amount: 60_000 }, { title: "D 애플 할부 ①", amount: 100_000 }, { title: "D 멤버십", amount: 10_000 }, { title: "E 클라우드 AWS 요금", amount: 20_000 },
      { title: "F 통신요금", amount: 50_000 }, { title: "전기요금(변동)", amount: 35_000 }, { title: "이름 없는 비용", amount: 1_000 },
    ];
    expect(fixedLabelNames(items)).toBe("할부 + 보험료 + 통신비 + 공과금 + 구독 비용");
    expect(fixedLabelNames([])).toBe("");
  });
});
