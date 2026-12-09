<script setup lang="ts">

import { CalendarClock, CreditCard, Target, Wallet } from "@lucide/vue";
import { computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import SpendCalendar from "@/components/calendar/SpendCalendar.vue";
import { CALENDAR_PERMS } from "@/lib/calendar";
import KpiCard from "@/components/dashboard/KpiCard.vue";
import NoticeBanners from "@/components/dashboard/NoticeBanners.vue";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AppHeader from "@/components/AppHeader.vue";
import { Button } from "@/components/ui/button";
import DashboardSkeleton from "@/components/skeletons/DashboardSkeleton.vue";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";
import Reveal from "@/ux/vue/Reveal.vue";
import { useBooted } from "@/ux/vue/useBooted";
import { won } from "@/lib/format";

import { usePermissions } from "@/stores/permissions";
import { useDashboard } from "@/useDashboard";

const d = useDashboard();
const perms = usePermissions();
const router = useRouter();

onMounted(d.load);
// 첫 화면에 필요한 것이 모두 오면(또는 에러가 나면) 참이 되고 그대로 유지된다. 그 전에는 화면 전체를 뼈대 하나로 덮는다.
const booted = useBooted(() => !d.loading.value || !!d.error.value);

// 계산의 출발점을 보여 준다: 언제 센 얼마에서 시작하는지. 기준 시각이 없으면 기간 시작 금액으로 계산 중이라고 알린다.
const basis = computed(() => {
  const plan = d.plan.value;
  if (!plan) return null;
  if (plan.balance_at) {
    const [date, time] = plan.balance_at.split("T");
    const [, m, day] = (date ?? "").split("-");
    return { text: `${Number(m)}/${Number(day)} ${(time ?? "").slice(0, 5)}에 센 ${won(plan.kept)} 기준`, warn: false };
  }
  return { text: `기간 시작 금액 ${won(plan.kept)}에서 계산 중이에요 · 설정에서 지금 남은 돈을 다시 저장해 주세요`, warn: true };
});
const gapSub = computed(() => {
  const g = d.gap.value, end = d.endBalance.value;
  if (!g || end === null) return "";
  return g.reached ? `예상 ${won(end)} · 목표보다 ${won(g.diff)} 많아요` : `예상 ${won(end)} · 목표까지 ${won(-g.diff)} 부족해요`;
});
const lowSub = computed(() => {
  const l = d.low.value, now = d.nowBalance.value;
  if (!l || now === null || l.balance >= now) return "오늘 기준";
  const [, m, day] = l.day.split("-");
  return `${Number(m)}/${Number(day)}에 ${won(l.balance)}까지 내려가요`;
});
</script>

<template>
  <div class="min-h-screen">
    <AppHeader wide />

    <main class="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <CrossfadeSwap :loading="!booted">
        <template #skeleton><DashboardSkeleton /></template>
        <div class="space-y-4">
          <Reveal :index="0">
            <h1 class="tabular text-xl font-semibold tracking-tight">{{ d.period.value.label }}</h1>
            <p v-if="basis && perms.can('kpi:read')" :class="['text-sm', basis.warn ? 'text-warning' : 'text-muted-foreground']">{{ basis.text }}</p>
          </Reveal>

          <NoticeBanners />

          <div v-if="d.error.value" class="border-destructive/40 bg-destructive/5 text-destructive rounded-lg border p-4 text-sm">
            불러오지 못했어요: {{ d.error.value }}
            <Button variant="outline" size="sm" class="ml-3" @click="d.load()">다시 시도</Button>
          </div>

          <Reveal v-if="!d.error.value && !d.plan.value" :index="1">
            <div class="bg-muted text-muted-foreground flex flex-wrap items-center justify-between gap-3 rounded-lg p-4 text-sm">
              <span>아직 돈 계획이 없어요. 보는 기간과 그 기간 시작 때 가진 돈을 넣으면 "남은 돈"이 보여요.</span>
              <Button v-if="perms.can('plan:write')" size="sm" @click="router.push({ name: 'plan' })">계획 입력</Button>
            </div>
          </Reveal>

          <template v-else-if="!d.error.value">
            <Reveal v-if="perms.can('kpi:read')" :index="1">
              <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <KpiCard v-if="d.nowBalance.value !== null" title="잔액" :icon="Wallet" :value="won(d.nowBalance.value)" :sub="lowSub" :tone="d.nowBalance.value < 0 ? 'bad' : 'default'" />
                <KpiCard v-else title="이 기간 지출" :icon="Wallet" :value="won(d.used.value)" sub="계획을 저장하면 잔액이 보여요" />
                <KpiCard v-if="d.target.value !== null && d.gap.value" title="목표 잔액" :icon="Target" :value="won(d.target.value)" :sub="gapSub" :tone="d.gap.value.reached ? 'good' : 'bad'" />
                <KpiCard :title="d.unit.value === 'week' ? '이번 주 지출' : '오늘 지출'" :icon="CalendarClock" :value="won(d.unit.value === 'week' ? d.week.value : d.todaySpent.value)" :sub="d.unit.value === 'week' ? '월요일부터' : '오늘 하루'">
                  <template #action>
                    <Tabs v-model="d.unit.value">
                      <TabsList class="h-7"><TabsTrigger value="day" class="px-2 text-xs">일별</TabsTrigger><TabsTrigger value="week" class="px-2 text-xs">주별</TabsTrigger></TabsList>
                    </Tabs>
                  </template>
                </KpiCard>
                <KpiCard v-if="d.nextExpense.value" title="다음 지출 일정" :icon="CreditCard" :value="won(Math.abs(d.nextExpense.value.amount))" :sub="`${d.nextExpense.value.title} · D-${d.dday.value}`" tone="warn" />
              </section>
            </Reveal>

            <Reveal v-if="perms.canAny(CALENDAR_PERMS)" :index="2"><SpendCalendar /></Reveal>
          </template>
        </div>
      </CrossfadeSwap>
    </main>
  </div>
</template>
