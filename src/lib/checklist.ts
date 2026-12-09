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

/** 복사할 입금 정보: 입금 계좌별로 금액을 합쳐 "입금계좌 금액원"을 한 줄씩(큰 금액 먼저). 계좌가 없는 항목은 뺀다. */
export function depositText(items: Pick<CheckItem, "pay_to" | "amount">[]): string {
  const byAccount = new Map<string, number>();
  for (const i of items) {
    const to = i.pay_to?.trim();
    if (to) byAccount.set(to, (byAccount.get(to) ?? 0) + i.amount);
  }
  return [...byAccount].sort((a, b) => b[1] - a[1]).map(([to, amount]) => `${to} ${amount.toLocaleString("ko-KR")}원`).join("\n");
}
