import { describe, expect, it } from "vitest";
import type { Plan } from "@/api/types";
import { emptyPlan, normalizePlan, remindDays, remindKey, validatePlan } from "@/lib/plan";

const ok = (): Plan => ({
  cycle_start_day: 10, allowance_target: 400000, kept: 1000000, holding: 100000,
  items: [{ date: "2026-12-15", title: " 카드 ", amount: 500000, kind: "expense" }],
});

describe("validatePlan — 서버 규칙과 같다", () => {
  it("정상 계획은 통과", () => {
    expect(validatePlan(ok())).toBeNull();
    expect(validatePlan(emptyPlan())).toBeNull();
  });
  it("월급일은 1~28", () => {
    for (const d of [0, 29, 10.5, -1]) expect(validatePlan({ ...ok(), cycle_start_day: d })).toMatch(/월급일/);
    for (const d of [1, 28]) expect(validatePlan({ ...ok(), cycle_start_day: d })).toBeNull();
  });
  it("금액은 0 이상 정수, 10억 이하", () => {
    expect(validatePlan({ ...ok(), kept: -1 })).toMatch(/처음 금액/);
    expect(validatePlan({ ...ok(), holding: 1_000_000_001 })).toMatch(/보유금/);
    expect(validatePlan({ ...ok(), allowance_target: 1.5 })).toMatch(/목표 잔액/);
  });
  it("일정: 날짜·이름·금액 검사", () => {
    const bad = (patch: object) => validatePlan({ ...ok(), items: [{ ...ok().items[0]!, ...patch }] });
    expect(bad({ date: "12/15" })).toMatch(/1번째 일정의 날짜/);
    expect(bad({ date: "2026-02-31" })).toMatch(/날짜/);
    expect(bad({ title: "   " })).toMatch(/이름/);
    expect(bad({ title: "가".repeat(61) })).toMatch(/이름/);
    expect(bad({ amount: 1.5 })).toMatch(/금액/);
    expect(bad({ amount: 2_000_000_000 })).toMatch(/금액/);
  });
  it("항목 100개 초과·메모 200자 초과", () => {
    const many = Array.from({ length: 101 }, () => ok().items[0]!);
    expect(validatePlan({ ...ok(), items: many })).toMatch(/100개/);
    expect(validatePlan({ ...ok(), next_kept_note: "가".repeat(201) })).toMatch(/200자/);
  });
});

describe("normalizePlan", () => {
  it("제목 공백 제거, 지출은 음수·입금은 양수, 날짜순 정렬", () => {
    const p = normalizePlan({
      ...ok(),
      items: [
        { date: "2026-12-20", title: " 보험 ", amount: 50000, kind: "expense" },
        { date: "2026-12-10", title: "월급", amount: -1200000, kind: "income" },
        { date: "2026-12-31", title: "메모", amount: 0, kind: "info" },
      ],
      next_kept_note: "   ",
    });
    expect(p.items.map((i) => [i.date, i.title, i.amount])).toEqual([["2026-12-10", "월급", 1200000], ["2026-12-20", "보험", -50000], ["2026-12-31", "메모", 0]]);
    expect(p.next_kept_note).toBeUndefined();
  });
});

describe("보는 기간", () => {
  const base = { ...emptyPlan(), kept: 100 };
  it("둘 다 비면 통과, 하나만 있으면 거절", () => {
    expect(validatePlan(base)).toBeNull();
    expect(validatePlan({ ...base, period_start: "2026-12-10" })).toContain("함께");
  });
  it("순서·형식·길이 검사", () => {
    expect(validatePlan({ ...base, period_start: "2026-12-10", period_end: "2026-12-09" })).toContain("빠를 수 없어요");
    expect(validatePlan({ ...base, period_start: "12/10", period_end: "2026-12-20" })).toContain("올바르지");
    expect(validatePlan({ ...base, period_start: "2026-01-01", period_end: "2027-12-31" })).toContain("400일");
    expect(validatePlan({ ...base, period_start: "2026-12-10", period_end: "2026-12-10" })).toBeNull();
  });
  it("저장 전 정리: 빈 문자열은 null", () => {
    expect(normalizePlan({ ...base, period_start: "", period_end: "" }).period_start).toBeNull();
  });
});

describe("반복 일정", () => {
  const item = { date: "2026-12-20", title: "보험", amount: 100, kind: "expense" as const };
  it("한 번/매월만 허용하고, 저장 전 빈 값은 null로", () => {
    const base = { ...emptyPlan(), kept: 1, period_start: "2026-12-01", period_end: "2026-12-31" };
    expect(validatePlan({ ...base, items: [{ ...item, repeat: "monthly" }] })).toBeNull();
    expect(validatePlan({ ...base, items: [{ ...item, repeat: "weekly" as never }] })).toContain("반복");
    expect(normalizePlan({ ...base, items: [item] }).items[0]!.repeat).toBeNull();
    expect(normalizePlan({ ...base, items: [{ ...item, repeat: "monthly" }] }).items[0]!.repeat).toBe("monthly");
  });
});

describe("balance_at", () => {
  it("저장 전 정리에서 빈 값은 null, 시각이 아니면 거절", () => {
    const base = { ...emptyPlan(), kept: 1, period_start: "2026-12-01", period_end: "2026-12-31" };
    expect(normalizePlan({ ...base, balance_at: "" }).balance_at).toBeNull();
    expect(validatePlan({ ...base, balance_at: "어제" })).toContain("시각");
    expect(validatePlan({ ...base, balance_at: "2026-12-07T20:45:00+09:00" })).toBeNull();
  });
});

describe("목표 잔액 입력", () => {
  it("비우면 0으로 저장하고, 음수·소수는 거절한다", () => {
    const base = { ...emptyPlan(), kept: 1, period_start: "2026-12-01", period_end: "2026-12-31" };
    expect(normalizePlan({ ...base, allowance_target: "" as unknown as number }).allowance_target).toBe(0);
    expect(validatePlan({ ...base, allowance_target: "" as unknown as number })).toBeNull();
    expect(validatePlan({ ...base, allowance_target: -1 })).toContain("목표 잔액");
    expect(validatePlan({ ...base, allowance_target: 1.5 })).toContain("목표 잔액");
    expect(validatePlan({ ...base, allowance_target: 300000 })).toBeNull();
  });
});

describe("미리 알림·영업일 보정", () => {
  const base = { ...emptyPlan(), kept: 1, period_start: "2026-12-01", period_end: "2026-12-31" };
  const item = { date: "2026-12-10", title: "원리금", amount: 204400, kind: "info" as const, repeat: "monthly" as const };
  it("선택지 ↔ 일수 변환", () => {
    expect(remindKey([1, 3])).toBe("3,1");
    expect(remindKey(null)).toBe("");
    expect(remindDays("3,1")).toEqual([3, 1]);
    expect(remindDays("")).toBeNull();
  });
  it("서버와 같은 규칙으로 검증", () => {
    expect(validatePlan({ ...base, items: [{ ...item, remind_days: [3, 1], bizday: "next" }] })).toBeNull();
    for (const bad of [[0], [31], [1, 2, 3, 4], [3, 3]]) expect(validatePlan({ ...base, items: [{ ...item, remind_days: bad }] })).toContain("미리 알림");
    expect(validatePlan({ ...base, items: [{ ...item, bizday: "later" as never }] })).toContain("영업일");
  });
  it("저장 전 정리: 빈 값은 null", () => {
    const n = normalizePlan({ ...base, items: [{ ...item, remind_days: [], bizday: null }] }).items[0]!;
    expect(n.remind_days).toBeNull();
    expect(n.bizday).toBeNull();
    expect(normalizePlan({ ...base, items: [{ ...item, remind_days: [3, 1], bizday: "prev" }] }).items[0]).toMatchObject({ remind_days: [3, 1], bizday: "prev" });
  });
});
