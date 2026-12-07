import { computed, ref, shallowRef } from "vue";
import { getAudit, getLimits, getPlan, getSpends } from "@/api/spend";
import type { AuditEntry, Limit, Plan, Spend } from "@/api/types";
import { balanceSeries, byCategory, daily, inPeriod, lowPoint, total, upcoming, weekTotal } from "@/lib/aggregate";
import { daysBetween, kstDate, periodOf, weekStartOf } from "@/lib/cycle";

const todayOf = (now: Date) => { const t = kstDate(now); return `${t.y}-${String(t.m).padStart(2, "0")}-${String(t.d).padStart(2, "0")}`; };

/** 대시보드 한 화면의 데이터와 파생 값. 계산은 `lib/aggregate.ts`, 이 파일은 불러오기와 묶기만 한다. */
export function useDashboard(clock: () => Date = () => new Date()) {
  const loading = ref(true);
  const error = ref<string | null>(null);
  const spends = shallowRef<Spend[]>([]);
  const limits = shallowRef<Limit[]>([]);
  const plan = shallowRef<Plan | null>(null);
  const audit = shallowRef<AuditEntry[]>([]);

  const now = () => clock();
  const period = computed(() => periodOf(plan.value, now()));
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

  const inRange = computed(() => inPeriod(spends.value, period.value));
  const used = computed(() => total(inRange.value));
  const categories = computed(() => byCategory(inRange.value, limits.value));
  const days = computed(() => daily(inRange.value, period.value, today.value));
  const week = computed(() => weekTotal(spends.value, weekStartOf(now())));
  const recent = computed(() => [...inRange.value].sort((a, b) => b.spent_at.localeCompare(a.spent_at)).slice(0, 8));
  const series = computed(() => (plan.value ? balanceSeries(plan.value, inRange.value, period.value, today.value) : []));
  /** 기간 끝의 예상 잔액 */
  const endBalance = computed(() => (series.value.length ? series.value[series.value.length - 1]!.balance : null));
  /** 앞으로 가장 낮아지는 지점(= 그만큼은 안전하게 쓸 수 있는 돈의 상한) */
  const low = computed(() => lowPoint(series.value, today.value));
  const comingUp = computed(() => (plan.value ? upcoming(plan.value, today.value) : []));
  const nextExpense = computed(() => comingUp.value.find((i) => i.kind === "expense") ?? null);
  const dday = computed(() => (nextExpense.value ? daysBetween(today.value, nextExpense.value.date) : null));

  return { loading, error, plan, audit, period, load, used, categories, days, week, recent, series, endBalance, low, comingUp, nextExpense, dday, today };
}
