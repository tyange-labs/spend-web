<script setup lang="ts">
import { useSections } from "@/stores/sections";
import { ArrowLeft, Search } from "@lucide/vue";
import { computed, nextTick, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import HeaderTools from "@/components/HeaderTools.vue";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import PaymentsSkeleton from "@/components/skeletons/PaymentsSkeleton.vue";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";
import Reveal from "@/ux/vue/Reveal.vue";
import ScrollTopButton from "@/ux/vue/ScrollTopButton.vue";
import { useBooted } from "@/ux/vue/useBooted";
import { categoryTotals, filterPayments, groupByDay } from "@/lib/aggregate";
import { won } from "@/lib/format";
import { useDashboard } from "@/useDashboard";

const router = useRouter();
const sec = useSections();
const route = useRoute();
const d = useDashboard();
const booted = useBooted(() => !d.loading.value || !!d.error.value);
const target = ref<string | null>(null);
const focusDay = ref<string | null>(null);

// ?day=YYYY-MM-DD 이면 그날 영역으로 간다(그날 결제가 없으면 그대로 맨 위).
function resolveTarget(): string | null {
  const day = route.query.day;
  return typeof day === "string" && groups.value.some((g) => g.day === day) ? day : null;
}

onMounted(async () => {
  await d.load();
  await nextTick();
  target.value = resolveTarget();
  if (!target.value) return;
  focusDay.value = target.value;
  await nextTick();
  document.getElementById(`day-${target.value}`)?.scrollIntoView({ block: "start" });
  setTimeout(() => { focusDay.value = null; }, 2500);
});

const query = ref("");
const category = ref<string | null>(null);

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
const dayLabel = (day: string) => {
  const [y, m, dd] = day.split("-").map(Number) as [number, number, number];
  return `${m}/${dd} (${WEEKDAY[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()]})`;
};
const time = (iso: string) => iso.slice(11, 16);

const chips = computed(() => categoryTotals(d.payments.value));
const shown = computed(() => filterPayments(d.payments.value, { query: query.value, category: category.value }));
const groups = computed(() => groupByDay(shown.value));
const sum = computed(() => shown.value.reduce((s, r) => s + r.amount, 0));
</script>

<template>
  <div class="min-h-screen">
    <header class="bg-background/80 sticky top-0 z-10 border-b backdrop-blur">
      <div class="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div class="flex items-center gap-2">
          <Button v-if="sec.canOpen('dashboard')" variant="ghost" size="icon" aria-label="돌아가기" @click="router.push({ name: 'dashboard' })"><ArrowLeft class="size-4" /></Button>
          <h1 class="text-sm font-semibold">결제 내역</h1>
        </div>
        <HeaderTools><span class="tabular text-muted-foreground mr-1 text-xs">{{ d.period.value.label }}</span></HeaderTools>
      </div>
    </header>

    <main class="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <div v-if="d.error.value" class="border-destructive/40 bg-destructive/5 text-destructive rounded-lg border p-4 text-sm">
        불러오지 못했어요: {{ d.error.value }}
        <Button variant="outline" size="sm" class="ml-3" @click="d.load()">다시 시도</Button>
      </div>

      <CrossfadeSwap :loading="!booted">
        <template #skeleton><PaymentsSkeleton /></template>
        <div v-if="!d.error.value" class="space-y-4">
        <Reveal :index="0" class="space-y-4">
        <div class="relative">
          <Search class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input v-model="query" type="search" placeholder="가맹점 검색" aria-label="가맹점 검색" class="pl-9" />
        </div>

        <div class="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="group" aria-label="카테고리">
          <button type="button" :class="['shrink-0 rounded-full border px-3 py-1 text-xs transition-colors', category === null ? 'bg-foreground text-background border-foreground' : 'text-muted-foreground hover:bg-muted']" @click="category = null">전체 {{ d.payments.value.length }}</button>
          <button v-for="c in chips" :key="c.category" type="button" :class="['shrink-0 rounded-full border px-3 py-1 text-xs transition-colors', category === c.category ? 'bg-foreground text-background border-foreground' : 'text-muted-foreground hover:bg-muted']" @click="category = category === c.category ? null : c.category">{{ c.category }} {{ c.count }}</button>
        </div>

        <p class="text-muted-foreground text-sm">{{ shown.length }}건 · 합계 <span class="text-foreground tabular font-medium">{{ won(sum) }}</span></p>

        </Reveal>

        <p v-if="groups.length === 0" class="text-muted-foreground py-10 text-center text-sm">조건에 맞는 결제가 없어요.</p>

        <Reveal v-for="(g, i) in groups" :key="g.day" :index="i + 1">
        <Card :id="`day-${g.day}`" :class="['scroll-mt-20 gap-0 py-0 shadow-xs transition-shadow', focusDay === g.day && 'ring-foreground/40 ring-2']">
          <div class="bg-muted/40 flex items-baseline justify-between rounded-t-xl px-5 py-2.5 text-sm">
            <span class="font-medium">{{ dayLabel(g.day) }}</span>
            <span class="tabular text-muted-foreground text-xs">{{ won(g.total) }}</span>
          </div>
          <CardContent class="divide-y px-5">
            <div v-for="r in g.items" :key="r.spend_id" class="flex items-start gap-3 py-3">
              <span class="tabular text-muted-foreground w-11 shrink-0 pt-0.5 text-xs">{{ time(r.spent_at) }}</span>
              <div class="min-w-0 flex-1">
                <div class="text-sm font-medium break-words">{{ r.merchant }}</div>
                <div class="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" class="font-normal">{{ r.category }}</Badge>
                  <Badge v-if="r.amount < 0" variant="secondary" class="font-normal">취소</Badge>
                  <span v-if="r.card" class="text-muted-foreground text-xs">{{ r.card }}</span>
                </div>
              </div>
              <span :class="['tabular shrink-0 text-sm font-medium', r.amount < 0 && 'text-success']">{{ r.amount.toLocaleString() }}원</span>
            </div>
          </CardContent>
        </Card>
        </Reveal>
        </div>
      </CrossfadeSwap>
      <ScrollTopButton bottom="1.5rem" />
    </main>
  </div>
</template>
