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

const wonText = (n: number): string => `${n.toLocaleString("ko-KR")}원`;

/**
 * 복사할 입금 안내. 입금 계좌별로 묶어 (큰 합계 먼저) 원리금 내역을 한 줄씩 쓰고 끝에 "총 N원을 <계좌>로 입금"을 붙인다.
 * 입금 계좌가 없는 항목(자동 차감 등)은 마지막에 "입금 필요 없음"으로 따로 적는다. 블록 사이는 빈 줄.
 */
export function depositText(items: Pick<CheckItem, "title" | "pay_to" | "amount">[]): string {
  const groups = new Map<string, { title: string; amount: number }[]>();
  const none: { title: string; amount: number }[] = [];
  for (const i of items) {
    const to = i.pay_to?.trim();
    if (!to) { none.push(i); continue; }
    groups.set(to, [...(groups.get(to) ?? []), i]);
  }
  const blocks = [...groups]
    .map(([to, list]) => ({ to, list, sum: list.reduce((a, b) => a + b.amount, 0) }))
    .sort((a, b) => b.sum - a.sum)
    .map(({ to, list, sum }) => [...list.map((i) => `${i.title} ${wonText(i.amount)}`), `총 ${wonText(sum)}을 ${to} 계좌로 입금`].join("\n"));
  if (none.length) blocks.push(none.map((i) => `${i.title} ${wonText(i.amount)} → 입금 필요 없음`).join("\n"));
  return blocks.join("\n\n");
}
