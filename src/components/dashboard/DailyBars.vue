<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DayRow } from "@/lib/aggregate";
import { won } from "@/lib/format";

const props = defineProps<{ rows: DayRow[]; rangeLabel: string }>();

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
const label = (day: string) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return `${m}/${d} (${WEEKDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`;
};

// 눌러서 고른 날. 처음엔 가장 최근 날(오늘)을 보여 준다.
const picked = ref<string | null>(null);
watch(() => props.rows, () => { if (picked.value && !props.rows.some((r) => r.day === picked.value)) picked.value = null; });
const selected = computed(() => props.rows.find((r) => r.day === picked.value) ?? props.rows[props.rows.length - 1] ?? null);
const total = computed(() => props.rows.reduce((s, r) => s + r.amount, 0));

const W = 560, BASE = 140;
const bars = computed(() => {
  const n = Math.max(props.rows.length, 1);
  const max = Math.max(1, ...props.rows.map((r) => r.amount));
  const slot = W / n;
  const w = Math.min(40, Math.max(6, slot * 0.7));
  return props.rows.map((r, i) => {
    const h = r.amount === 0 ? 2 : Math.max(4, Math.round((r.amount / max) * 110));
    const [, m, d] = r.day.split("-");
    return { key: r.day, slotX: i * slot, slot, x: i * slot + (slot - w) / 2, w, h, y: BASE - h, amount: r.amount, label: `${Number(m)}/${Number(d)}` };
  });
});
const showEvery = computed(() => Math.ceil(props.rows.length / 8));
const compact = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(n % 10000 === 0 ? 0 : 1)}만` : n >= 1000 ? `${(n / 1000).toFixed(1)}천` : String(n));
</script>

<template>
  <Card class="shadow-xs">
    <CardHeader>
      <CardTitle class="text-sm">일별 지출</CardTitle>
      <CardAction><span class="text-muted-foreground text-xs">{{ rangeLabel }} · 합계 {{ won(total) }}</span></CardAction>
    </CardHeader>
    <CardContent>
      <div v-if="selected" class="mb-2 flex items-baseline gap-3">
        <span class="text-muted-foreground text-sm">{{ label(selected.day) }}</span>
        <span class="tabular text-xl font-semibold">{{ won(selected.amount) }}</span>
        <span class="text-muted-foreground text-xs">막대를 누르면 그날 금액이 보여요</span>
      </div>
      <svg viewBox="0 0 560 175" class="w-full" role="img" aria-label="일별 지출 막대 그래프">
        <g v-for="(b, i) in bars" :key="b.key" class="cursor-pointer" @click="picked = b.key">
          <rect :x="b.slotX" y="0" :width="b.slot" :height="BASE + 8" fill="transparent" />
          <rect :x="b.x" :y="b.y" :width="b.w" :height="b.h" rx="4" :class="selected?.day === b.key ? 'fill-foreground' : 'fill-muted-foreground/25'" />
          <text v-if="b.amount > 0 && (rows.length <= 14 || selected?.day === b.key)" :x="b.x + b.w / 2" :y="b.y - 5" text-anchor="middle" font-size="11" class="fill-foreground">{{ rows.length <= 14 ? won(b.amount).replace('원', '') : compact(b.amount) }}</text>
          <text v-if="i % showEvery === 0" :x="b.x + b.w / 2" y="162" text-anchor="middle" font-size="11" class="fill-muted-foreground">{{ b.label }}</text>
        </g>
      </svg>
    </CardContent>
  </Card>
</template>
