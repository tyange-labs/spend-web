/** 원 단위 금액 → "1,234원" */
export const won = (n: number): string => `${Math.round(n).toLocaleString("ko-KR")}원`;

/** 부호가 있는 금액 → "+1,200,000" / "-50,000" */
export const signed = (n: number): string => `${n > 0 ? "+" : n < 0 ? "-" : ""}${Math.abs(Math.round(n)).toLocaleString("ko-KR")}`;

/** 한도 대비 정수 퍼센트(내림, 100 초과도 그대로). 한도가 없으면 0. */
export const percent = (used: number, limit: number): number => (limit > 0 ? Math.floor((used * 100) / limit) : 0);

export type Level = "ok" | "warn" | "over";

/** 서버와 같은 기준: 한도의 80% 이상이면 warn, 한도 이상이면 over (정수 비교). */
export const levelOf = (used: number, limit: number): Level =>
  limit <= 0 ? "ok" : used >= limit ? "over" : used * 100 >= limit * 80 ? "warn" : "ok";

/** "2026-12-07T15:43:00+09:00" → "12/7 15:43" */
export const shortTime = (iso: string): string => {
  const m = /^\d{4}-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  return m ? `${Number(m[1])}/${Number(m[2])} ${m[3]}:${m[4]}` : iso;
};
