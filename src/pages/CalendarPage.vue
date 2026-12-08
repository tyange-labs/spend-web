<script setup lang="ts">
import { ArrowLeft, ChevronLeft, ChevronRight } from "@lucide/vue";
import { computed, onMounted, ref, shallowRef, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getPlan, getSpends } from "@/api/spend";
import type { Plan, Spend } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { dayOf } from "@/lib/aggregate";
import { calendarEntries, dayLabel, gridRange, groupEntries, LAYERS, layerTotals, monthGrid, monthOfDay, monthTitle, netFlow, shiftMonth, type LayerId } from "@/lib/calendar";
import { kstDate } from "@/lib/cycle";
import { signed, won } from "@/lib/format";
import { cn } from "@/lib/utils";

const router = useRouter();
const route = useRoute();
const pad = (n: number) => String(n).padStart(2, "0");
const t = kstDate(new Date());
const today = `${t.y}-${pad(t.m)}-${pad(t.d)}`;
const month = ref(typeof route.query.month === "string" && /^\d{4}-\d{2}$/.test(route.query.month) ? route.query.month : today.slice(0, 7));
const selected = ref(today.startsWith(month.value) ? today : `${month.value}-01`);
const plan = shallowRef<Plan | null>(null);
const spends = shallowRef<Spend[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);

// 켜고 끈 층은 이 기기에 기억한다(저장이 막혀 있어도 화면은 그대로 동작).
const KEY = "calendar-layers";
const on = ref<Record<LayerId, boolean>>({ spend: true, income: true, loan: true, fixed: true, card: true });
try { Object.assign(on.value, JSON.parse(localStorage.getItem(KEY) ?? "{}")); } catch { /* 저장 불가 */ }
watch(on, (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* 저장 불가 */ } }, { deep: true });

const weeks = computed(() => monthGrid(month.value));
const entries = computed(() => { const r = gridRange(month.value); return calendarEntries(plan.value, spends.value, r.from, r.to, today); });
const byDay = computed(() => groupEntries(entries.value, on.value));
const totals = computed(() => layerTotals(entries.value, month.value));
const dayList = computed(() => byDay.value.get(selected.value) ?? []);
const dayPayments = computed(() => (on.value.spend ? spends.value.filter((s) => dayOf(s) === selected.value).sort((a, b) => a.spent_at.localeCompare(b.spent_at)) : []));
const flow = computed(() => netFlow(dayList.value));

async function load() {
  loading.value = true;
  error.value = null;
  try {
    const r = gridRange(month.value);
    const [p, s] = await Promise.all([plan.value ? Promise.resolve(plan.value) : getPlan().catch(() => null), getSpends({ start: r.from, endExclusive: r.to, label: "" })]);
    plan.value = p;
    spends.value = s;
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

function go(delta: number) {
  month.value = shiftMonth(month.value, delta);
  selected.value = `${month.value}-01`;
  router.replace({ query: { month: month.value } });
  load();
}
function backToToday() {
  month.value = today.slice(0, 7);
  selected.value = today;
  router.replace({ query: {} });
  load();
}
const toggle = (id: LayerId) => { on.value = { ...on.value, [id]: !on.value[id] }; };
const layerOf = (id: LayerId) => LAYERS.find((l) => l.id === id)!;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const short = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(n % 10000 ? 1 : 0).replace(/\.0$/, "")}만` : n.toLocaleString("ko-KR"));
const dots = (list: { layer: LayerId }[]) => [...new Set(list.map((e) => e.layer))];
</script>

<template>
  <div class="min-h-screen">
    <header class="bg-background/80 sticky top-0 z-10 border-b backdrop-blur">
      <div class="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div class="flex items-center gap-2">
          <Button variant="ghost" size="icon" aria-label="돌아가기" @click="router.push({ name: 'dashboard' })"><ArrowLeft class="size-4" /></Button>
          <h1 class="text-sm font-semibold">소비 캘린더</h1>
        </div>
        <div class="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="이전 달" @click="go(-1)"><ChevronLeft class="size-4" /></Button>
          <span class="tabular min-w-24 text-center text-sm font-medium">{{ monthTitle(month) }}</span>
          <Button variant="ghost" size="icon" aria-label="다음 달" @click="go(1)"><ChevronRight class="size-4" /></Button>
          <Button variant="outline" size="sm" :disabled="month === today.slice(0, 7)" @click="backToToday">오늘</Button>
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6">
      <div v-if="error" class="border-destructive/40 bg-destructive/5 text-destructive rounded-lg border p-4 text-sm">
        불러오지 못했어요: {{ error }}
        <Button variant="outline" size="sm" class="ml-3" @click="load()">다시 시도</Button>
      </div>

      <div class="flex flex-wrap gap-2" role="group" aria-label="표시할 항목">
        <button
          v-for="l in LAYERS" :key="l.id" type="button" :aria-pressed="on[l.id]"
          :class="cn('inline-flex items-center gap-2 rounded-full border py-1.5 pr-3 pl-2.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none', on[l.id] ? 'text-foreground bg-card' : 'text-muted-foreground')"
          :style="{ borderColor: on[l.id] ? l.color : undefined }" @click="toggle(l.id)"
        >
          <span class="size-2.5 rounded-full border-2" :style="{ borderColor: l.color, background: on[l.id] ? l.color : 'transparent' }" />
          <span :class="on[l.id] ? '' : 'line-through'">{{ l.label }}</span>
          <span class="tabular text-muted-foreground text-xs">{{ short(totals[l.id]) }}</span>
        </button>
      </div>

      <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div :class="cn('bg-border grid grid-cols-7 gap-px overflow-hidden rounded-xl border transition-opacity', loading && 'opacity-60')" role="grid" :aria-label="monthTitle(month)">
          <div v-for="w in WEEKDAYS" :key="w" class="bg-card text-muted-foreground py-1.5 text-center text-xs" role="columnheader">{{ w }}</div>
          <template v-for="wk in weeks" :key="wk[0]">
            <button
              v-for="day in wk" :key="day" type="button" role="gridcell" :aria-selected="day === selected" :aria-label="dayLabel(day)"
              :class="cn('bg-card flex min-h-16 flex-col gap-0.5 overflow-hidden p-1 text-left sm:min-h-26 sm:p-1.5', monthOfDay(day) !== month && 'opacity-40', day === selected && 'ring-foreground ring-2 ring-inset')"
              @click="selected = day"
            >
              <span class="text-muted-foreground flex text-xs"><b :class="cn('font-normal', day === today && 'bg-foreground text-background rounded-full px-1.5')">{{ Number(day.slice(8)) }}</b></span>
              <template v-for="e in (byDay.get(day) ?? []).slice(0, 3)" :key="e.layer + e.title">
                <span class="hidden items-center gap-1 text-[11px] leading-tight whitespace-nowrap sm:flex">
                  <i class="size-1.5 shrink-0 rounded-full" :style="{ background: layerOf(e.layer).color }" />
                  <span class="min-w-0 truncate">{{ e.title }}</span>
                  <b :class="cn('tabular ml-auto font-semibold', e.layer === 'income' && 'text-(--cal-income)')">{{ e.layer === 'income' ? '+' : '' }}{{ short(e.amount) }}</b>
                </span>
              </template>
              <span v-if="(byDay.get(day)?.length ?? 0) > 3" class="text-muted-foreground hidden text-[11px] sm:block">+{{ byDay.get(day)!.length - 3 }}건 더</span>
              <span class="mt-auto flex flex-wrap gap-0.5 sm:hidden"><i v-for="id in dots(byDay.get(day) ?? [])" :key="id" class="size-1.5 rounded-full" :style="{ background: layerOf(id).color }" /></span>
            </button>
          </template>
        </div>

        <Card>
          <CardContent class="space-y-2 p-4">
            <h2 class="text-sm font-semibold">{{ dayLabel(selected) }}<span v-if="selected === today" class="text-muted-foreground font-normal"> · 오늘</span></h2>
            <ul v-if="dayList.length" class="divide-y">
              <li v-for="e in dayList" :key="e.layer + e.title" class="flex items-center gap-2 py-2 text-sm">
                <i class="size-2 shrink-0 rounded-full" :style="{ background: layerOf(e.layer).color }" />
                <span class="min-w-0 flex-1">{{ e.title }}<span v-if="e.planned && e.layer !== 'spend'" class="text-muted-foreground ml-1.5 rounded border px-1 text-[10.5px]">예정</span></span>
                <b :class="cn('tabular font-semibold', e.layer === 'income' && 'text-(--cal-income)')">{{ e.layer === 'income' ? '+' : e.layer === 'spend' && e.refund ? '+' : '−' }}{{ won(e.amount) }}</b>
              </li>
            </ul>
            <p v-else class="text-muted-foreground py-2 text-sm">켜 둔 항목에 표시할 내역이 없어요.</p>
            <div v-if="dayList.length" class="flex justify-between border-t border-dashed pt-2 text-sm font-semibold"><span>이날 순흐름</span><span :class="flow >= 0 ? 'text-(--cal-income)' : ''">{{ signed(flow) }}원</span></div>
            <details v-if="dayPayments.length" class="text-muted-foreground text-xs">
              <summary class="cursor-pointer py-1">결제 {{ dayPayments.length }}건 보기</summary>
              <div v-for="s in dayPayments" :key="s.spend_id" class="flex justify-between gap-2 py-0.5"><span class="truncate">{{ s.spent_at.slice(11, 16) }} {{ s.merchant }}</span><span class="tabular">{{ won(s.amount) }}</span></div>
            </details>
            <p class="text-muted-foreground pt-1 text-[11px]">원리금은 다른 계좌에서 나가서 순흐름에 넣지 않아요. 공휴일·주말로 밀리는 출금일은 일정에 적은 날짜로 보여요.</p>
          </CardContent>
        </Card>
      </div>
    </main>
  </div>
</template>
