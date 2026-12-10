import { toRaw } from "vue";
import type { Plan, PlanItem } from "@/api/types";

/** 서버(`spend_api.rs::validate_plan`)와 같은 규칙. 화면에서 먼저 알려 주려고 같은 검사를 한 번 더 한다. */
export const MAX_MONEY = 1_000_000_000;
export const MAX_ITEMS = 100;
export const MAX_PERIOD_DAYS = 400;

export const KINDS: { value: PlanItem["kind"]; label: string }[] = [
  { value: "expense", label: "지출" },
  { value: "income", label: "입금" },
  { value: "info", label: "알림" },
];

/** 미리 알림 선택지. `key`는 일수를 쉼표로 이은 값("3,1"), 빈 값은 알림 없음. */
export const REMINDS: { key: string; label: string }[] = [
  { key: "", label: "알림 없음" },
  { key: "3,1", label: "3일 전 · 1일 전" },
  { key: "1", label: "1일 전" },
  { key: "3", label: "3일 전" },
  { key: "7,3,1", label: "7일·3일·1일 전" },
];
export const BIZDAYS: { value: "" | "next" | "prev"; label: string }[] = [
  { value: "", label: "날짜 그대로" },
  { value: "next", label: "다음 영업일(출금)" },
  { value: "prev", label: "이전 영업일(급여)" },
];

export const remindKey = (days: number[] | null | undefined): string => (days && days.length ? [...days].sort((a, b) => b - a).join(",") : "");
export const remindDays = (key: string): number[] | null => (key ? key.split(",").map(Number) : null);
/** 서버 규칙: 1~30 사이의 서로 다른 값 최대 3개 */
export const validRemindDays = (days: number[]): boolean => days.length <= 3 && new Set(days).size === days.length && days.every((d) => Number.isInteger(d) && d >= 1 && d <= 30);

export const emptyPlan = (): Plan => ({ cycle_start_day: 10, allowance_target: 0, kept: 0, holding: 0, items: [], next_kept_note: "" });

export const newItem = (date: string): PlanItem => ({ date, title: "", amount: 0, kind: "expense", repeat: null, remind_days: null, bizday: null });

const isDate = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

/** 틀린 곳이 있으면 사람이 읽을 첫 메시지, 없으면 null */
export function validatePlan(plan: Plan): string | null {
  if (!Number.isInteger(plan.cycle_start_day) || plan.cycle_start_day < 1 || plan.cycle_start_day > 28) return "월급일은 1~28 사이의 숫자여야 해요.";
  for (const [name, v] of [["목표 잔액", Number(plan.allowance_target) || 0], ["처음 금액", plan.kept], ["보유금", plan.holding]] as const) {
    if (!Number.isInteger(v) || v < 0 || v > MAX_MONEY) return `${name}은 0 이상 ${MAX_MONEY.toLocaleString("ko-KR")} 이하의 정수여야 해요.`;
  }
  const [ps, pe] = [plan.period_start || null, plan.period_end || null];
  if ((ps === null) !== (pe === null)) return "기간은 시작일과 종료일을 함께 넣어 주세요.";
  if (ps !== null && pe !== null) {
    if (!isDate(ps) || !isDate(pe)) return "기간의 날짜가 올바르지 않아요.";
    if (ps > pe) return "기간의 종료일이 시작일보다 빠를 수 없어요.";
    if ((Date.parse(`${pe}T00:00:00Z`) - Date.parse(`${ps}T00:00:00Z`)) / 86_400_000 > MAX_PERIOD_DAYS) return `기간은 ${MAX_PERIOD_DAYS}일 이하여야 해요.`;
  }
  if (plan.balance_at && Number.isNaN(Date.parse(plan.balance_at))) return "금액을 센 시각이 올바르지 않아요.";
  if (plan.items.length > MAX_ITEMS) return `일정은 ${MAX_ITEMS}개까지 넣을 수 있어요.`;
  for (const [i, item] of plan.items.entries()) {
    const n = i + 1;
    if (!isDate(item.date)) return `${n}번째 일정의 날짜가 올바르지 않아요.`;
    const title = item.title.trim();
    if (title === "" || [...title].length > 60) return `${n}번째 일정의 이름은 1~60자여야 해요.`;
    if (item.repeat != null && item.repeat !== "monthly") return `${n}번째 일정의 반복 값이 올바르지 않아요.`;
    if (item.remind_days && !validRemindDays(item.remind_days)) return `${n}번째 일정의 미리 알림 일수가 올바르지 않아요.`;
    if (item.bizday != null && item.bizday !== "next" && item.bizday !== "prev") return `${n}번째 일정의 영업일 보정 값이 올바르지 않아요.`;
    if (!Number.isInteger(item.amount) || Math.abs(item.amount) > MAX_MONEY) return `${n}번째 일정의 금액이 올바르지 않아요.`;
  }
  if ([...(plan.next_kept_note ?? "")].length > 200) return "메모는 200자 이하여야 해요.";
  return null;
}

/** 저장 전 정리: 제목 공백 제거, 지출은 음수·입금은 양수로 맞추고, 빈 메모는 뺀다. */
export function normalizePlan(plan: Plan): Plan {
  return {
    ...plan,
    // 목표 잔액 칸을 비우면 "정하지 않음"(0)
    allowance_target: Math.trunc(Number(plan.allowance_target) || 0),
    items: plan.items
      .map((i) => ({ ...i, repeat: i.repeat === "monthly" ? ("monthly" as const) : null, remind_days: i.remind_days && i.remind_days.length ? i.remind_days : null, bizday: i.bizday === "next" || i.bizday === "prev" ? i.bizday : null, title: i.title.trim(), amount: i.kind === "info" ? i.amount : i.kind === "expense" ? -Math.abs(i.amount) : Math.abs(i.amount) }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    next_kept_note: plan.next_kept_note?.trim() ? plan.next_kept_note.trim() : undefined,
    period_start: plan.period_start || null,
    period_end: plan.period_end || null,
    balance_at: plan.balance_at || null,
  };
}

// v-for 키: 이름·날짜로 만들면 글자를 칠 때마다 키가 바뀌어 칸이 다시 만들어지고 포커스가 사라진다. 항목 객체마다 한 번 정한 번호를 쓴다.
const itemIds = new WeakMap<object, number>();
let nextItemId = 1;
export function itemKey(item: object): number {
  const raw = toRaw(item);
  let id = itemIds.get(raw);
  if (id === undefined) { id = nextItemId++; itemIds.set(raw, id); }
  return id;
}
