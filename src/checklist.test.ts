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
  it("계좌별로 내역을 적고 끝에 총합과 계좌를 붙이며, 계좌 없는 항목은 입금 필요 없음으로 적는다", () => {
    const items = [
      { title: "가 원리금", pay_to: "가은행 000-00-0000", amount: 300_000 }, { title: "나 원리금", pay_to: "나은행 111-11-1111", amount: 200_000 },
      { title: "가 이자", pay_to: "가은행 000-00-0000", amount: 50_000 }, { title: "다 마통 이자", pay_to: null, amount: 9_000 },
    ];
    expect(depositText(items)).toBe(
      "가 원리금 300,000원\n가 이자 50,000원\n총 350,000원을 가은행 000-00-0000 계좌로 입금\n\n나 원리금 200,000원\n총 200,000원을 나은행 111-11-1111 계좌로 입금\n\n다 마통 이자 9,000원 → 입금 필요 없음",
    );
    expect(depositText([])).toBe("");
    expect(depositText([{ title: "다 마통 이자", pay_to: "  ", amount: 5_000 }])).toBe("다 마통 이자 5,000원 → 입금 필요 없음");
  });
});
