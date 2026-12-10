import { describe, expect, it } from "vitest";
import type { RecommendationItem } from "@/api/types";
import { budgetChanges, budgetTotals, essentialLeft, fillSuggested, flexLeft, flexSpent, parseLimit, projectedEndBalance, spentByCategory } from "@/lib/budget";
import { renderMarkdown } from "@/lib/markdown";

const items: RecommendationItem[] = [
  { category: "편의점", average_monthly: 128_000, suggested: 145_000, current_limit: 100_000 },
  { category: "교통", average_monthly: 0, suggested: 0, current_limit: 40_000 },
  { category: "카페", average_monthly: 39_000, suggested: 45_000, current_limit: null },
];

describe("budget", () => {
  it("입력을 원 단위 정수로 읽는다", () => {
    expect(parseLimit("145,000")).toBe(145_000);
    expect(parseLimit(" 35000원 ")).toBe(35_000);
    expect(parseLimit("")).toBeNull();
    expect(parseLimit("0")).toBeNull(); // 0은 "한도 없음"과 같다
    expect(parseLimit("abc")).toBeUndefined();
    expect(parseLimit("-5")).toBeUndefined();
  });
  it("추천 금액이 있는 카테고리만 채운다", () => {
    const inputs = { 편의점: "100000", 교통: "40000", 카페: "" };
    expect(fillSuggested(items, inputs)).toEqual({ 편의점: "145000", 교통: "40000", 카페: "45000" });
  });
  it("바뀐 카테고리만 저장 대상이고, 비우면 한도를 없앤다", () => {
    const r = budgetChanges(items, { 편의점: "145000", 교통: "", 카페: "" });
    expect(r.invalid).toBeNull();
    expect(r.changes).toEqual([{ category: "편의점", monthly_limit: 145_000 }, { category: "교통", monthly_limit: null }]);
  });
  it("잘못된 값이 있으면 저장하지 않고 이름을 알려 준다", () => {
    const r = budgetChanges(items, { 편의점: "abc", 교통: "40000", 카페: "" });
    expect(r).toEqual({ changes: [], invalid: "편의점" });
  });
  it("필요 예상 예산은 입력칸의 합이고, 비었거나 잘못된 칸은 0으로 센다", () => {
    expect(budgetTotals(items, { 편의점: "145000", 교통: "40000", 카페: "45000" })).toEqual({ needed: 230_000, suggested: 190_000, saved: 140_000 });
    expect(budgetTotals(items, { 편의점: "145000", 교통: "", 카페: "abc" }).needed).toBe(145_000);
    expect(budgetTotals(items, {}).needed).toBe(0);
  });
  it("예비비 한 줄을 붙여도 합계·저장·추천 채우기가 다른 카테고리와 같다", () => {
    const withReserve = [...items, { category: "예비비", average_monthly: 0, suggested: 20_000, current_limit: 40_000 }];
    expect(budgetTotals(withReserve, { 편의점: "100000", 예비비: "20000" }).needed).toBe(120_000);
    expect(budgetChanges(withReserve, { 예비비: "20000" }).changes).toEqual([{ category: "예비비", monthly_limit: 20_000 }]);
    expect(fillSuggested(withReserve, {}).예비비).toBe("20000");
  });
  it("마크다운의 HTML 태그는 글자로만 보인다", () => {
    const html = renderMarkdown("## 총평\n<script>alert(1)</script>\n- 항목");
    expect(html).toContain("<h2>총평</h2>");
    expect(html).not.toContain("<script>");
    expect(html).toContain("<li>항목</li>");
  });
});

const ESS = ["의료", "배달", "카페", "구독", "교통", "예비비"];
const rec = (category: string, current: number | null): RecommendationItem => ({ category, average_monthly: 0, suggested: 0, current_limit: current });

describe("필수 보호 + 재량 한 숫자", () => {
  const rows = [rec("교통", 40_000), rec("카페", 60_000), rec("예비비", 50_000), rec("쇼핑", 100_000)];
  const inputs = { 교통: "40000", 카페: "60000", 예비비: "50000", 쇼핑: "100000" };
  const spent = spentByCategory([
    { category: "교통", amount: 10_000 }, { category: "카페", amount: 70_000 }, { category: "쇼핑", amount: 20_000 }, { category: "편의점", amount: 30_000 }, { category: "편의점", amount: -5_000 },
  ]);
  it("카테고리별 지출 합은 환불(음수)까지 합친다", () => {
    expect(spent).toEqual({ 교통: 10_000, 카페: 70_000, 쇼핑: 20_000, 편의점: 25_000 });
  });
  it("필수 남은 한도: 넘겨 쓴 카페(−10,000)는 0이고 다른 필수가 메우지 않는다", () => {
    expect(essentialLeft(rows, inputs, spent, ESS)).toBe(30_000 + 0 + 50_000);
  });
  it("재량 남은 한도: 필수가 아닌 모든 카테고리 지출(쇼핑·편의점)을 한 숫자에서 뺀다. 한 숫자가 없으면 0", () => {
    expect(flexSpent(spent, ESS)).toBe(45_000);
    expect(flexLeft(150_000, spent, ESS)).toBe(105_000);
    expect(flexLeft(40_000, spent, ESS)).toBe(0);
    expect(flexLeft(null, spent, ESS)).toBe(0);
  });
  it("재량을 넘겨 써도 필수 남은 한도는 그대로다(필수 몫을 건드리지 않는다)", () => {
    const heavy = spentByCategory([{ category: "쇼핑", amount: 500_000 }]);
    expect(essentialLeft(rows, inputs, heavy, ESS)).toBe(40_000 + 60_000 + 50_000);
  });
  it("한도 없는 필수 카테고리는 남은 한도 0", () => {
    expect(essentialLeft([rec("교통", null)], { 교통: "" }, {}, ESS)).toBe(0);
  });
});

describe("projectedEndBalance (기간 끝 예상 잔액)", () => {
  it("쓴 돈이 없으면 필수·재량 남은 한도 전부를 뺀다", () => {
    expect(projectedEndBalance(433_000, 0, 80_000, 150_000)).toBe(203_000);
  });
  it("센 뒤 쓴 돈은 현금에서도 빠진다 — 재량 안에서 쓰면 쓴 만큼 남은 재량이 줄어 결과는 같다", () => {
    const before = projectedEndBalance(433_000, 0, 80_000, 150_000);
    const afterSpending = projectedEndBalance(433_000, 50_000, 80_000, 100_000);
    expect(afterSpending).toBe(before);
  });
  it("재량을 넘겨 쓰면 초과분만큼 예상 잔액이 바로 줄어든다(다른 한도가 메우지 않는다)", () => {
    const within = projectedEndBalance(433_000, 150_000, 80_000, 0);
    const over = projectedEndBalance(433_000, 200_000, 80_000, 0);
    expect(over).toBe(within - 50_000);
  });
  it("대시보드 잔액(센 값 − 쓴 돈)에서 남은 한도들을 뺀 값과 같다", () => {
    const kept = 500_000, outflow = 67_577, spent = 6_200, eLeft = 80_000, fLeft = 143_800;
    expect(projectedEndBalance(kept - outflow, spent, eLeft, fLeft)).toBe(kept - spent - outflow - eLeft - fLeft);
  });
});

describe("budgetChanges: 잘못된 칸", () => {
  const rec = (category: string, current: number | null): RecommendationItem => ({ category, average_monthly: 0, suggested: 0, current_limit: current });
  it("잘못된 칸(숫자가 아님)이 있으면 그 이름을 알려 주고 변경은 비운다 — 화면은 이걸 '바뀜'으로 보고 저장을 켠다", () => {
    const b = budgetChanges([rec("가", 1000), rec("나", 2000)], { 가: "1500", 나: "abc" });
    expect(b.invalid).toBe("나");
    expect(b.changes).toEqual([]);
  });
});
