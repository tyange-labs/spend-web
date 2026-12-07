<script setup lang="ts">
import { computed } from "vue";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DayRow } from "@/lib/aggregate";

const props = defineProps<{ rows: DayRow[]; rangeLabel: string }>();

const W = 560, BASE = 160;
const bars = computed(() => {
  const n = Math.max(props.rows.length, 1);
  const max = Math.max(1, ...props.rows.map((r) => r.amount));
  const w = Math.min(52, Math.max(10, (W - (n - 1) * 8) / n));
  const gap = n > 1 ? (W - n * w) / (n - 1) : 0;
  const top = props.rows.reduce((best, r) => (r.amount > (best?.amount ?? 0) ? r : best), undefined as DayRow | undefined);
  return props.rows.map((r, i) => {
    const h = r.amount === 0 ? 2 : Math.max(4, Math.round((r.amount / max) * 130));
    const [, m, d] = r.day.split("-");
    return { key: r.day, x: i * (w + gap), w, h, y: BASE - h, top: top?.day === r.day && r.amount > 0, label: `${Number(m)}/${Number(d)}`, k: r.amount ? (r.amount / 1000).toFixed(1) + "k" : "" };
  });
});
const showEvery = computed(() => Math.ceil(props.rows.length / 12));
</script>

<template>
  <Card class="shadow-xs">
    <CardHeader>
      <CardTitle class="text-sm">일별 지출</CardTitle>
      <CardAction><span class="text-muted-foreground text-xs">{{ rangeLabel }}</span></CardAction>
    </CardHeader>
    <CardContent>
      <svg viewBox="-12 0 584 190" class="w-full" role="img" aria-label="일별 지출 막대 그래프">
        <g v-for="(b, i) in bars" :key="b.key">
          <rect :x="b.x" :y="b.y" :width="b.w" :height="b.h" rx="5" :class="b.top ? 'fill-foreground' : 'fill-muted-foreground/25'" />
          <text v-if="i % showEvery === 0" :x="b.x + b.w / 2" y="178" text-anchor="middle" font-size="11" class="fill-muted-foreground">{{ b.label }}</text>
          <text v-if="b.k && rows.length <= 14" :x="b.x + b.w / 2" :y="b.y - 6" text-anchor="middle" font-size="10.5" class="fill-muted-foreground">{{ b.k }}</text>
        </g>
      </svg>
    </CardContent>
  </Card>
</template>
