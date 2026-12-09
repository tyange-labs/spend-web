import type { CheckItem } from "@/api/types";

/** 'YYYY-MM' 달의 첫날과 마지막 날(실제 출금일 기준 조회 범위) */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

export type CheckState = "done" | "waiting" | "overdue" | "upcoming";

/** 한 회차의 상태: 모두 승인 = done, 오늘 이전인데 미확정 = overdue, 오늘 이후 = upcoming, 나머지(오늘 포함) = waiting */
export function stateOf(item: CheckItem, today: string): CheckState {
  if (item.confirmed) return "done";
  if (item.actual < today) return "overdue";
  if (item.actual > today) return "upcoming";
  return "waiting";
}

export interface CheckSummary {
  total: number;
  confirmed: number;
  overdue: number;
  amount: number;
  confirmedAmount: number;
}

export function summarize(items: CheckItem[], today: string): CheckSummary {
  const s: CheckSummary = { total: items.length, confirmed: 0, overdue: 0, amount: 0, confirmedAmount: 0 };
  for (const i of items) {
    s.amount += i.amount;
    if (i.confirmed) { s.confirmed += 1; s.confirmedAmount += i.amount; }
    else if (stateOf(i, today) === "overdue") s.overdue += 1;
  }
  return s;
}

/** 복사할 입금 정보: "입금 계좌 금액". 계좌가 없으면 금액만. */
export function depositText(item: Pick<CheckItem, "pay_to" | "amount">): string {
  const amount = `${item.amount.toLocaleString("ko-KR")}원`;
  const to = item.pay_to?.trim();
  return to ? `${to} ${amount}` : amount;
}
