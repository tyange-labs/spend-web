import { describe, expect, it } from "vitest";
import type { Limit, Plan, Spend } from "@/api/types";
import { byCategory, ceiling, daily, inPeriod, total, upcoming, weekTotal } from "@/lib/aggregate";
import { customPeriod, cycleOf, daysBetween, defaultRange, eachDay, monthOf, periodOf, weekStartOf } from "@/lib/cycle";
import { levelOf, percent, shortTime, signed, won } from "@/lib/format";

// KST 정오 근처의 UTC 시각 (12:00 KST = 03:00 UTC)
const at = (ymd: string) => new Date(`${ymd}T03:00:00Z`);

describe("cycleOf — 월급일(10일) 기준 주기", () => {
  it("10일 이후면 이번 달 10일 ~ 다음 달 9일", () => {
    const c = cycleOf(at("2026-12-15"));
    expect(c).toEqual({ start: "2026-12-10", endExclusive: "2027-01-10", label: "12/10 ~ 1/9" });
  });
  it("10일 이전이면 지난 달 10일부터", () => {
    const c = cycleOf(at("2026-12-07"));
    expect(c.start).toBe("2026-11-10");
    expect(c.endExclusive).toBe("2026-12-10");
    expect(c.label).toBe("11/10 ~ 12/9");
  });
  it("정확히 10일은 새 주기의 첫날", () => {
    expect(cycleOf(at("2026-12-10")).start).toBe("2026-12-10");
    expect(cycleOf(at("2026-12-09")).start).toBe("2026-11-10");
  });
  it("연말·연초를 넘긴다", () => {
    expect(cycleOf(at("2027-01-05"))).toMatchObject({ start: "2026-12-10", endExclusive: "2027-01-10" });
    expect(cycleOf(at("2026-01-03"))).toMatchObject({ start: "2025-12-10", endExclusive: "2026-01-10" });
  });
  it("UTC 날짜와 KST 날짜가 다른 시각은 KST로 본다", () => {
    // 2026-12-09 20:00 UTC = 2026-12-10 05:00 KST → 새 주기
    expect(cycleOf(new Date("2026-12-09T20:00:00Z")).start).toBe("2026-12-10");
  });
});

describe("monthOf·weekStartOf·eachDay", () => {
  it("달력 월", () => {
    expect(monthOf(at("2026-12-07"))).toEqual({ start: "2026-12-01", endExclusive: "2027-01-01", label: "12/1 ~ 12/31" });
  });
  it("주 시작은 월요일(2026-12-07이 월요일)", () => {
    expect(weekStartOf(at("2026-12-07"))).toBe("2026-12-07");
    expect(weekStartOf(at("2026-12-13"))).toBe("2026-12-07");
    expect(weekStartOf(at("2026-12-06"))).toBe("2026-11-30");
  });
  it("날짜 나열·일수", () => {
    expect(eachDay("2026-12-30", "2027-01-02")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01"]);
    expect(daysBetween("2026-12-10", "2027-01-10")).toBe(31);
  });
});

const spend = (id: number, ymd: string, category: string, amount: number): Spend => ({
  spend_id: id, spent_at: `${ymd}T12:00:00+09:00`, merchant: "가게" + id, amount, card: "체크", category,
});

describe("aggregate", () => {
  const p = cycleOf(at("2026-12-15"));
  const spends = [
    spend(1, "2026-12-09", "커피", 9999), // 주기 밖(전날)
    spend(2, "2026-12-10", "편의점", 3000),
    spend(3, "2026-12-10", "커피", 2000),
    spend(4, "2026-12-12", "편의점", 5000),
    spend(5, "2026-12-12", "쇼핑", 7000), // 한도 없는 카테고리
    spend(6, "2027-01-10", "커피", 1), // 주기 밖(다음 주기 첫날)
  ];
  const limits: Limit[] = [{ category: "편의점", monthly_limit: 90000 }, { category: "커피", monthly_limit: 35000 }, { category: "배달", monthly_limit: 40000 }];

  it("기간 경계: 시작일 포함, 끝 날짜 미포함", () => {
    const got = inPeriod(spends, p);
    expect(got.map((s) => s.spend_id)).toEqual([2, 3, 4, 5]);
    expect(total(got)).toBe(17000);
  });
  it("카테고리: 한도 있는 것이 먼저, 쓰지 않은 한도도 0으로, 한도 없는 지출은 뒤에", () => {
    expect(byCategory(inPeriod(spends, p), limits)).toEqual([
      { category: "편의점", used: 8000, limit: 90000 },
      { category: "커피", used: 2000, limit: 35000 },
      { category: "배달", used: 0, limit: 40000 },
      { category: "쇼핑", used: 7000, limit: null },
    ]);
  });
  it("일별: 오늘까지 0원 날도 채운다", () => {
    const d = daily(inPeriod(spends, p), p, "2026-12-12");
    expect(d.map((x) => x.day)).toEqual(["2026-12-10", "2026-12-11", "2026-12-12"]);
    expect(d.map((x) => x.amount)).toEqual([5000, 0, 12000]);
  });
  it("일별: 주기가 끝난 뒤 오늘이면 주기 전체", () => {
    expect(daily([], p, "2027-02-01")).toHaveLength(31);
  });
  it("이번 주 합계", () => {
    expect(weekTotal(spends, "2026-12-12")).toBe(7000 + 5000 + 1);
  });
});

describe("plan", () => {
  const plan: Plan = {
    cycle_start_day: 10, allowance_target: 400000, kept: 1200000, holding: 250000,
    items: [
      { date: "2026-12-10", title: "월급", amount: 1200000, kind: "income" },
      { date: "2026-12-15", title: "카드", amount: -900000, kind: "expense" },
      { date: "2026-12-20", title: "보험", amount: -50000, kind: "expense" },
      { date: "2026-12-25", title: "당비", amount: -1000, kind: "expense" },
      { date: "2027-01-15", title: "다음 주기 카드", amount: -280000, kind: "expense" },
      { date: "2026-12-31", title: "메모", amount: 0, kind: "info" },
    ],
  };
  it("천장 = 남기는 금액 + 보유금 − 기간 안의 지출 (499,000원)", () => {
    expect(ceiling(plan, cycleOf(at("2026-12-15")))).toBe(499000);
  });
  it("다음 주기 지출·수입·메모는 천장에서 빼지 않는다", () => {
    expect(ceiling({ ...plan, items: [plan.items[0]!, plan.items[4]!, plan.items[5]!] }, cycleOf(at("2026-12-15")))).toBe(1450000);
  });
  it("다가오는 일정은 오늘 이후, 날짜순, 개수 제한", () => {
    expect(upcoming(plan, "2026-12-16", 2).map((i) => i.title)).toEqual(["보험", "당비"]);
  });
});

describe("format", () => {
  it("금액·부호·시각", () => {
    expect(won(900000)).toBe("900,000원");
    expect(signed(1200000)).toBe("+1,200,000");
    expect(signed(-50000)).toBe("-50,000");
    expect(shortTime("2026-12-07T15:43:00+09:00")).toBe("12/7 15:43");
  });
  it("한도 단계: 서버와 같은 80% / 100% 경계", () => {
    expect(levelOf(79999, 100000)).toBe("ok");
    expect(levelOf(80000, 100000)).toBe("warn");
    expect(levelOf(99999, 100000)).toBe("warn");
    expect(levelOf(100000, 100000)).toBe("over");
    expect(levelOf(5, 0)).toBe("ok");
    expect(percent(82000, 100000)).toBe(82);
    expect(percent(99999, 100000)).toBe(99);
  });
});

describe("직접 정한 기간", () => {
  it("끝일을 포함해 다음 날을 끝(미포함)으로 둔다", () => {
    expect(customPeriod("2026-12-10", "2027-01-09")).toEqual({ start: "2026-12-10", endExclusive: "2027-01-10", label: "12/10 ~ 1/9" });
  });
  it("계획에 기간이 있으면 그것을, 없으면 월급일 주기를 쓴다", () => {
    const plan = { cycle_start_day: 10, period_start: "2026-12-01", period_end: "2026-12-07" };
    expect(periodOf(plan, at("2026-12-20")).label).toBe("12/1 ~ 12/7");
    expect(periodOf({ cycle_start_day: 10 }, at("2026-12-20")).label).toBe("12/10 ~ 1/9");
    expect(periodOf(null, at("2026-12-20")).label).toBe("12/10 ~ 1/9");
  });
  it("기본 입력 범위는 주기의 첫날~마지막 날", () => {
    expect(defaultRange(at("2026-12-20"))).toEqual({ start: "2026-12-10", end: "2027-01-09" });
  });
});
