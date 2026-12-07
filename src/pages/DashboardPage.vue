<script setup lang="ts">
import { useDark, useToggle } from "@vueuse/core";
import { CalendarClock, CreditCard, LogOut, Moon, Settings2, Sun, Target, Wallet } from "@lucide/vue";
import { computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import CategoryTotals from "@/components/dashboard/CategoryTotals.vue";
import DailyBars from "@/components/dashboard/DailyBars.vue";
import KpiCard from "@/components/dashboard/KpiCard.vue";
import RecentTable from "@/components/dashboard/RecentTable.vue";
import BalanceLine from "@/components/dashboard/BalanceLine.vue";
import AuditList from "@/components/dashboard/AuditList.vue";
import UpcomingList from "@/components/dashboard/UpcomingList.vue";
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
  return { text: `기간 시작 금액 ${won(plan.kept)}에서 계산 중이에요 · 톱니바퀴에서 지금 남은 돈을 다시 저장해 주세요`, warn: true };
});
const lowSub = computed(() => {
  const l = d.low.value;
  if (!l) return "";
  const [, m, day] = l.day.split("-");
  return l.balance < 0 ? `${Number(m)}/${Number(day)}에 부족해져요` : `${Number(m)}/${Number(day)}이 가장 낮은 날`;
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
          <Button variant="ghost" size="icon" aria-label="계획 편집" @click="router.push({ name: 'plan' })"><Settings2 class="size-4" /></Button>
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
          <KpiCard v-if="d.low.value" title="안전하게 쓸 수 있는 돈" :icon="Wallet" :value="won(Math.max(0, d.low.value.balance))" :sub="lowSub" :tone="d.low.value.balance < 0 ? 'bad' : 'default'" />
          <KpiCard v-else title="이 기간 지출" :icon="Wallet" :value="won(d.used.value)" sub="계획을 저장하면 예상 잔액이 보여요" />
          <KpiCard v-if="d.endBalance.value !== null" title="기간 끝 예상 잔액" :icon="Target" :value="won(d.endBalance.value)" sub="기간 마지막 날 기준" :tone="d.endBalance.value < 0 ? 'bad' : 'default'" />
          <KpiCard title="이번 주 지출" :icon="CalendarClock" :value="won(d.week.value)" sub="월요일부터" />
          <KpiCard v-if="d.nextExpense.value" title="다음 지출 일정" :icon="CreditCard" :value="won(Math.abs(d.nextExpense.value.amount))" :sub="`${d.nextExpense.value.title} · D-${d.dday.value}`" tone="warn" />
        </section>

        <BalanceLine v-if="d.series.value.length" :series="d.series.value" :today="d.today.value" :low="d.low.value" />

        <section class="grid gap-4 xl:grid-cols-5">
          <div class="xl:col-span-3"><DailyBars :rows="d.days.value" :range-label="d.period.value.label" /></div>
          <div class="xl:col-span-2"><CategoryTotals :rows="d.categories.value" :range-label="d.period.value.label" /></div>
        </section>

        <section class="grid gap-4 xl:grid-cols-5">
          <div class="xl:col-span-3"><RecentTable :rows="d.recent.value" /></div>
          <div class="xl:col-span-2"><UpcomingList :items="d.comingUp.value" :note="d.plan.value?.next_kept_note" /></div>
        </section>

        <AuditList :rows="d.audit.value" />
      </template>
    </main>
  </div>
</template>
