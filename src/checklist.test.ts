import { describe, expect, it } from "vitest";
import type { CheckItem } from "@/api/types";
import { depositText, monthRange, stateOf, summarize } from "@/lib/checklist";

const item = (actual: string, confirmed: boolean, amount = 1000): CheckItem => ({ key: actual, title: "x", amount, nominal: actual, actual, pay_to: null, approvals: [], confirmed, approved_by_me: false });

describe("checklist", () => {
  it("월 범위는 말일까지", () => {
    expect(monthRange("2026-12")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(monthRange("2027-02")).toEqual({ from: "2027-02-01", to: "2027-02-28" });
  });
  it("상태: 확정·확인 필요·오늘·예정", () => {
    const today = "2026-12-10";
    expect(stateOf(item("2026-12-01", true), today)).toBe("done");
    expect(stateOf(item("2026-12-01", false), today)).toBe("overdue");
    expect(stateOf(item("2026-12-10", false), today)).toBe("waiting");
    expect(stateOf(item("2026-12-20", false), today)).toBe("upcoming");
  });
  it("요약", () => {
    const s = summarize([item("2026-12-01", true, 300), item("2026-12-05", false, 200), item("2026-12-20", false, 100)], "2026-12-10");
    expect(s).toEqual({ total: 3, confirmed: 1, overdue: 1, amount: 600, confirmedAmount: 300 });
  });
});

describe("입금 정보 복사 문구", () => {
  it("같은 계좌는 금액을 합치고 큰 금액 순으로 한 줄씩, 계좌 없는 항목은 뺀다", () => {
    const items = [
      { pay_to: "가은행 000-00-0000", amount: 300_000 }, { pay_to: "나은행 111-11-1111", amount: 200_000 },
      { pay_to: "가은행 000-00-0000", amount: 50_000 }, { pay_to: null, amount: 9_000 }, { pay_to: "  ", amount: 1_000 },
    ];
    expect(depositText(items)).toBe("가은행 000-00-0000 350,000원\n나은행 111-11-1111 200,000원");
    expect(depositText([])).toBe("");
    expect(depositText([{ pay_to: null, amount: 5_000 }])).toBe("");
  });
});
