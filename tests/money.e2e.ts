import { test } from "@e2e-dev/web";
import { expect } from "e2e";

// 금액이 화면에 올바르게 보이는지 — 목 데이터(src/api/mock.ts)의 가짜 값으로, 모델 없이(locator만) 돈다.
// 기대값은 앱 코드가 아니라 목 데이터를 손으로 더해서 적었다. 목 데이터를 바꾸면 여기도 같이 바꾼다.
//  카테고리 한도: 편의점 100,000 + 카페 60,000 + 택시 30,000 + 교통 40,000 + 예비비 40,000 = 270,000
//  고정비용: 보험료 50,000 + 후원금 1,000 + (카드 안) 가 할부 30,000 + 나 구독 12,000 = 93,000 (카드대금 자체는 더하지 않는다)

test("예산: 필요 예상 예산은 변동 한도의 합이고 고정비용은 더하지 않는다", async ({ app, screen }) => {
  await app.open("/budgets");
  await expect(screen.getByTestId("needed-total")).toHaveText("270,000원");
  await expect(screen.getByTestId("fixed-total")).toContainText("93,000원");
  await expect(screen.getByText("총 363,000원")).toBeHidden();
});

test("예산: 한도를 고치면 필요 예상 예산이 그 차이만큼 바뀐다", async ({ app, screen }) => {
  await app.open("/budgets");
  await expect(screen.getByTestId("needed-total")).toHaveText("270,000원");
  await screen.getByLabel("편의점 월 예산(원)").fill("150000");
  await expect(screen.getByTestId("needed-total")).toHaveText("320,000원");
});

test("메인: 오늘 지출 카드에 남은 잔액 줄이 있다", async ({ app, screen }) => {
  await app.open("/");
  await expect(screen.getByTestId("kpi-today")).toContainText("오늘 지출");
  await expect(screen.getByTestId("kpi-today")).toContainText("남은 잔액");
  await expect(screen.getByTestId("kpi-today")).toContainText("1,000,000원");
});
