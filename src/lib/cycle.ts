/** 돈 주기(월급일 기준)와 달력 월 계산. 모든 날짜는 한국 시간(KST) 기준 'YYYY-MM-DD' 문자열로 다룬다. */

export interface Period {
  /** 포함하는 첫날 */
  start: string;
  /** 포함하지 않는 마지막 날(다음 기간의 첫날) */
  endExclusive: string;
  /** "12/10 ~ 1/9" */
  label: string;
}

const KST_MS = 9 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** `now`(UTC 순간)를 KST 달력 날짜로 */
export function kstDate(now: Date): { y: number; m: number; d: number; weekday: number } {
  const k = new Date(now.getTime() + KST_MS);
  return { y: k.getUTCFullYear(), m: k.getUTCMonth() + 1, d: k.getUTCDate(), weekday: k.getUTCDay() };
}

const addMonths = (y: number, m: number, delta: number) => {
  const idx = y * 12 + (m - 1) + delta;
  return { y: Math.floor(idx / 12), m: (idx % 12) + 1 };
};

const label = (start: string, endExclusive: string): string => {
  const last = new Date(Date.parse(`${endExclusive}T00:00:00Z`) - 86_400_000);
  const s = start.split("-").map(Number);
  return `${s[1]}/${s[2]} ~ ${last.getUTCMonth() + 1}/${last.getUTCDate()}`;
};

/** 월급일(`startDay`)부터 다음 달 `startDay` 전날까지의 주기. 예: 12/10 ~ 1/9 */
export function cycleOf(now: Date, startDay = 10): Period {
  const t = kstDate(now);
  const from = t.d >= startDay ? { y: t.y, m: t.m } : addMonths(t.y, t.m, -1);
  const to = addMonths(from.y, from.m, 1);
  const start = ymd(from.y, from.m, startDay);
  const endExclusive = ymd(to.y, to.m, startDay);
  return { start, endExclusive, label: label(start, endExclusive) };
}

/** 달력 월(1일 ~ 말일) */
export function monthOf(now: Date): Period {
  const t = kstDate(now);
  const to = addMonths(t.y, t.m, 1);
  const start = ymd(t.y, t.m, 1);
  const endExclusive = ymd(to.y, to.m, 1);
  return { start, endExclusive, label: label(start, endExclusive) };
}

/** 이번 주(월요일 시작)의 첫날 'YYYY-MM-DD' */
export function weekStartOf(now: Date): string {
  const t = kstDate(now);
  const sinceMonday = (t.weekday + 6) % 7;
  const monday = new Date(Date.UTC(t.y, t.m - 1, t.d) - sinceMonday * 86_400_000);
  return ymd(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate());
}

/** 두 날짜 사이 일수(`a` → `b`, 날짜 차이) */
export const daysBetween = (a: string, b: string): number =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** `start`부터 `endExclusive` 전까지 날짜 목록 */
export function eachDay(start: string, endExclusive: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < daysBetween(start, endExclusive); i++) {
    const dt = new Date(Date.parse(`${start}T00:00:00Z`) + i * 86_400_000);
    out.push(ymd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()));
  }
  return out;
}

/** 직접 정한 기간(양 끝 날짜 모두 포함). 예: `2026-12-10`, `2027-01-09` → "12/10 ~ 1/9" */
export function customPeriod(start: string, endInclusive: string): Period {
  const next = new Date(Date.parse(`${endInclusive}T00:00:00Z`) + 86_400_000);
  const endExclusive = ymd(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
  return { start, endExclusive, label: label(start, endExclusive) };
}

/** 계획에 기간이 있으면 그 기간, 없으면 월급일 기준 주기 */
export function periodOf(plan: { period_start?: string | null; period_end?: string | null; cycle_start_day: number } | null, now: Date): Period {
  if (plan?.period_start && plan.period_end) return customPeriod(plan.period_start, plan.period_end);
  return cycleOf(now, plan?.cycle_start_day ?? 10);
}

/** 기간 입력의 기본값: 월급일 주기의 첫날과 마지막 날(양 끝 포함) */
export function defaultRange(now: Date, startDay = 10): { start: string; end: string } {
  const p = cycleOf(now, startDay);
  const last = new Date(Date.parse(`${p.endExclusive}T00:00:00Z`) - 86_400_000);
  return { start: p.start, end: ymd(last.getUTCFullYear(), last.getUTCMonth() + 1, last.getUTCDate()) };
}

/** 날짜 `d`가 속한 주의 월요일 'YYYY-MM-DD' */
export function mondayOf(d: string): string {
  const [y, m, day] = d.split("-").map(Number) as [number, number, number];
  const sinceMonday = (new Date(Date.UTC(y, m - 1, day)).getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(y, m - 1, day) - sinceMonday * 86_400_000);
  return ymd(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate());
}

/** `d`에서 `n`일 뒤(음수면 앞) 'YYYY-MM-DD' */
export function addDays(d: string, n: number): string {
  const t = new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000);
  return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}
