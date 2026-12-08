<script setup lang="ts">
import { useDark, useToggle } from "@vueuse/core";
import { CalendarClock, CreditCard, List, LogOut, Moon, Settings2, Sun, Target, Wallet } from "@lucide/vue";
import { computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import CategoryTotals from "@/components/dashboard/CategoryTotals.vue";
import DailyBars from "@/components/dashboard/DailyBars.vue";
import KpiCard from "@/components/dashboard/KpiCard.vue";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { won } from "@/lib/format";
import { useAuth } from "@/stores/auth";
import { useDashboard } from "@/useDashboard";

const d = useDashboard();
const auth = useAuth();
const router = useRouter();
const isDark = useDark();
const toggleDark = useToggle(isDark);

onMounted(d.load);
// 막대를 누르면 그날(주별이면 그 주)의 결제 내역으로 간다.
const goPayments = (day: string) => router.push({ name: "payments", query: d.unit.value === "week" ? { week: day } : { day } });
const logout = () => { auth.logout(); router.push({ name: "login" }); };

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
    <header class="bg-background/80 sticky top-0 z-10 border-b backdrop-blur">
      <div class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div class="flex items-center gap-2">
          <div class="bg-foreground text-background grid size-7 place-items-center rounded-md text-xs font-bold">₩</div>
          <span class="text-sm font-semibold">소비 대시보드</span>
        </div>
        <div class="flex items-center gap-2">
          <Button variant="ghost" size="icon" aria-label="결제 내역" @click="router.push({ name: 'payments' })"><List class="size-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="설정" @click="router.push({ name: 'settings' })"><Settings2 class="size-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="다크 모드" @click="toggleDark()"><Sun v-if="isDark" class="size-4" /><Moon v-else class="size-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="로그아웃" @click="logout"><LogOut class="size-4" /></Button>
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
      <div>
        <h1 class="tabular text-xl font-semibold tracking-tight">{{ d.period.value.label }}</h1>
        <p v-if="basis" :class="['text-sm', basis.warn ? 'text-warning' : 'text-muted-foreground']">{{ basis.text }}</p>
      </div>

      <div v-if="d.error.value" class="border-destructive/40 bg-destructive/5 text-destructive rounded-lg border p-4 text-sm">
        불러오지 못했어요: {{ d.error.value }}
        <Button variant="outline" size="sm" class="ml-3" @click="d.load()">다시 시도</Button>
      </div>

      <template v-if="d.loading.value">
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Skeleton v-for="n in 4" :key="n" class="h-28 rounded-xl" /></div>
        <div class="grid gap-4 xl:grid-cols-5"><Skeleton class="h-72 rounded-xl xl:col-span-3" /><Skeleton class="h-72 rounded-xl xl:col-span-2" /></div>
      </template>

      <div v-if="!d.loading.value && !d.error.value && !d.plan.value" class="bg-muted text-muted-foreground flex flex-wrap items-center justify-between gap-3 rounded-lg p-4 text-sm">
        <span>아직 돈 계획이 없어요. 보는 기간과 그 기간 시작 때 가진 돈을 넣으면 "남은 돈"이 보여요.</span>
        <Button size="sm" @click="router.push({ name: 'plan' })">계획 입력</Button>
      </div>

      <template v-else-if="!d.error.value">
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

        <section class="grid gap-4 xl:grid-cols-5">
          <div class="xl:col-span-3"><DailyBars :rows="d.chartRows.value" :unit="d.unit.value" @pick="goPayments" /></div>
          <div class="xl:col-span-2"><CategoryTotals :rows="d.categories.value" :range-label="d.period.value.label" /></div>
        </section>

      </template>
    </main>
  </div>
</template>
