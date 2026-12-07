<script setup lang="ts">
import { useDark, useToggle } from "@vueuse/core";
import { CalendarClock, CreditCard, LogOut, Moon, Settings2, Sun, Target, Wallet } from "@lucide/vue";
import { computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import CategoryLimits from "@/components/dashboard/CategoryLimits.vue";
import DailyBars from "@/components/dashboard/DailyBars.vue";
import KpiCard from "@/components/dashboard/KpiCard.vue";
import RecentTable from "@/components/dashboard/RecentTable.vue";
import AuditList from "@/components/dashboard/AuditList.vue";
import UpcomingList from "@/components/dashboard/UpcomingList.vue";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { percent, won } from "@/lib/format";
import { useAuth } from "@/stores/auth";
import { useDashboard } from "@/useDashboard";

const d = useDashboard();
const auth = useAuth();
const router = useRouter();
const isDark = useDark();
const toggleDark = useToggle(isDark);

onMounted(d.load);
const logout = () => { auth.logout(); router.push({ name: "login" }); };

const title = computed(() => (d.mode.value === "cycle" ? "이번 주기" : "이번 달"));
const goal = computed(() => (d.target.value ? percent(d.used.value, d.target.value) : null));
const goalTone = computed(() => (goal.value === null ? "default" : goal.value >= 100 ? "bad" : goal.value >= 80 ? "warn" : "good"));
const limitNote = computed(() => (d.mode.value === "cycle" ? "월 한도 기준" : "달력 월 기준"));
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
          <Tabs v-model="d.mode.value">
            <TabsList><TabsTrigger value="cycle">주기</TabsTrigger><TabsTrigger value="month">달력</TabsTrigger></TabsList>
          </Tabs>
          <Button variant="ghost" size="icon" aria-label="계획 편집" @click="router.push({ name: 'plan' })"><Settings2 class="size-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="다크 모드" @click="toggleDark()"><Sun v-if="isDark" class="size-4" /><Moon v-else class="size-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="로그아웃" @click="logout"><LogOut class="size-4" /></Button>
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
      <div>
        <h1 class="text-xl font-semibold tracking-tight">{{ title }}</h1>
        <p class="text-muted-foreground text-sm">{{ d.period.value.label }}<template v-if="d.target.value"> · 용돈 목표 {{ won(d.target.value) }}</template></p>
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
        <span>아직 돈 계획이 없어요. 남기는 금액과 일정을 넣으면 "남은 돈"과 다가오는 일정이 보여요.</span>
        <Button size="sm" @click="router.push({ name: 'plan' })">계획 입력</Button>
      </div>

      <template v-else-if="!d.error.value">
        <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard v-if="d.left.value !== null" title="남은 돈" :icon="Wallet" :value="won(d.left.value)" :sub="`가용 ${won(d.ceil.value ?? 0)} 중`" :tone="d.left.value < 0 ? 'bad' : 'default'" />
          <KpiCard v-else title="이 기간 지출" :icon="Wallet" :value="won(d.used.value)" sub="계획을 저장하면 남은 돈이 보여요" />
          <KpiCard v-if="goal !== null" title="용돈 목표 대비" :icon="Target" :value="`${goal}%`" :sub="`${won(d.used.value)} / ${won(d.target.value ?? 0)}`" :tone="goalTone" />
          <KpiCard v-else title="이번 주 지출" :icon="CalendarClock" :value="won(d.week.value)" sub="월요일부터" />
          <KpiCard v-if="goal !== null" title="이번 주 지출" :icon="CalendarClock" :value="won(d.week.value)" sub="월요일부터" />
          <KpiCard v-if="d.nextExpense.value" title="다음 지출 일정" :icon="CreditCard" :value="won(Math.abs(d.nextExpense.value.amount))" :sub="`${d.nextExpense.value.title} · D-${d.dday.value}`" tone="warn" />
        </section>

        <section class="grid gap-4 xl:grid-cols-5">
          <div class="xl:col-span-3"><DailyBars :rows="d.days.value" :range-label="d.period.value.label" /></div>
          <div class="xl:col-span-2"><CategoryLimits :rows="d.categories.value" :note="limitNote" /></div>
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
