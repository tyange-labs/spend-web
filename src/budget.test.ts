import { describe, expect, it } from "vitest";
import type { RecommendationItem } from "@/api/types";
import { budgetChanges, budgetTotals, fillSuggested, parseLimit, projectedEndBalance } from "@/lib/budget";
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

describe("projectedEndBalance (기간 끝 예상 잔액)", () => {
  it("센 뒤 쓴 돈이 없으면 예산 전부를 뺀다", () => {
    expect(projectedEndBalance(433_000, 435_000, 0)).toBe(-2_000);
  });
  it("센 뒤 쓴 돈은 현금에서도 빠진다(예산 합이 같으면 쓴 돈과 상관없이 같은 값)", () => {
    // 예산 안에서 썼다면 '쓴 돈 + 남은 예산' = 예산 합이라 결과가 같아야 한다 — 빠뜨리면 쓴 만큼 높게 나왔다.
    expect(projectedEndBalance(433_000, 435_000, 6_200)).toBe(projectedEndBalance(433_000, 435_000, 0));
  });
  it("예산을 넘게 썼으면 쓴 만큼만 빠진다", () => {
    expect(projectedEndBalance(433_000, 435_000, 500_000)).toBe(-67_000);
  });
  it("대시보드 잔액(센 값 − 쓴 돈)에서 남은 예산을 뺀 값과 같다", () => {
    const kept = 500_000, outflow = 67_577, needed = 435_000, spent = 6_200;
    const nowBalance = kept - spent;
    expect(projectedEndBalance(kept - outflow, needed, spent)).toBe(nowBalance - outflow - (needed - spent));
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
