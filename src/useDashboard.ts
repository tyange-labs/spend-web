import { computed, ref, shallowRef, watch } from "vue";
import { getAudit, getLimits, getPlan, getSpends } from "@/api/spend";
import type { AuditEntry, Limit, Plan, Spend } from "@/api/types";
import { byCategory, ceiling, daily, inPeriod, total, upcoming, weekTotal } from "@/lib/aggregate";
import { cycleOf, kstDate, monthOf, weekStartOf, daysBetween } from "@/lib/cycle";

export type Mode = "cycle" | "month";

const todayOf = (now: Date) => { const t = kstDate(now); return `${t.y}-${String(t.m).padStart(2, "0")}-${String(t.d).padStart(2, "0")}`; };

/** 대시보드 한 화면의 데이터와 파생 값. 계산은 `lib/aggregate.ts`, 이 파일은 불러오기와 묶기만 한다. */
export function useDashboard(clock: () => Date = () => new Date()) {
  const mode = ref<Mode>("cycle");
  const loading = ref(true);
  const error = ref<string | null>(null);
  const spends = shallowRef<Spend[]>([]);
  const limits = shallowRef<Limit[]>([]);
  const plan = shallowRef<Plan | null>(null);
  const audit = shallowRef<AuditEntry[]>([]);

  const now = () => clock();
  const period = computed(() => (mode.value === "cycle" ? cycleOf(now(), plan.value?.cycle_start_day ?? 10) : monthOf(now())));
  const today = computed(() => todayOf(now()));

  async function load() {
    loading.value = true;
    error.value = null;
    try {
      // 계획은 주기 길이를 정하므로 먼저 받는다.
      plan.value = await getPlan().catch(() => null);
      const [s, l] = await Promise.all([getSpends(period.value), getLimits()]);
      audit.value = await getAudit().catch(() => []);
      spends.value = s;
      limits.value = l;
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e);
    } finally {
      loading.value = false;
    }
  }
  watch(mode, load);

  const inRange = computed(() => inPeriod(spends.value, period.value));
  const used = computed(() => total(inRange.value));
  const categories = computed(() => byCategory(inRange.value, limits.value));
  const days = computed(() => daily(inRange.value, period.value, today.value));
  const week = computed(() => weekTotal(spends.value, weekStartOf(now())));
  const recent = computed(() => [...inRange.value].sort((a, b) => b.spent_at.localeCompare(a.spent_at)).slice(0, 8));
  const ceil = computed(() => (plan.value ? ceiling(plan.value, period.value) : null));
  const left = computed(() => (ceil.value === null ? null : ceil.value - used.value));
  const target = computed(() => plan.value?.allowance_target ?? null);
  const comingUp = computed(() => (plan.value ? upcoming(plan.value, today.value) : []));
  const nextExpense = computed(() => comingUp.value.find((i) => i.kind === "expense") ?? null);
  const dday = computed(() => (nextExpense.value ? daysBetween(today.value, nextExpense.value.date) : null));

  return { mode, loading, error, plan, audit, period, load, used, categories, days, week, recent, ceil, left, target, comingUp, nextExpense, dday, today };
}
