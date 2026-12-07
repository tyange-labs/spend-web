<script setup lang="ts">
import { computed } from "vue";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { BalancePoint } from "@/lib/aggregate";
import { won } from "@/lib/format";

const props = defineProps<{ series: BalancePoint[]; today: string; low: BalancePoint | null }>();

const W = 560, H = 150, PAD_T = 30, PAD_B = 28;
const geo = computed(() => {
  const n = props.series.length;
  const vals = props.series.map((b) => b.balance);
  const lo = Math.min(0, ...vals);
  // 맨 위에 붙지 않게 위쪽 여유를 둔다(값이 모두 같아도 선이 가운데쯤 오도록)
  const top = Math.max(1, ...vals);
  const hi = top + (top - lo) * 0.25;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * W : W / 2);
  const y = (v: number) => PAD_T + (1 - (v - lo) / (hi - lo)) * (H - PAD_T - PAD_B);
  const pts = props.series.map((b, i) => ({ ...b, x: x(i), y: y(b.balance) }));
  // 오늘까지는 실선, 이후는 점선
  const firstFuture = pts.findIndex((p) => !p.actual);
  const path = (list: typeof pts) => list.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const past = firstFuture === -1 ? pts : pts.slice(0, firstFuture);
  const future = firstFuture === -1 ? [] : pts.slice(Math.max(0, firstFuture - 1));
  const todayPt = pts.find((p) => p.day === props.today) ?? null;
  const lowPt = props.low ? pts.find((p) => p.day === props.low!.day) ?? null : null;
  const zeroY = lo < 0 ? y(0) : null;
  const step = Math.max(1, Math.ceil(n / 8));
  const ticks = pts.filter((_, i) => i % step === 0).map((p) => { const [, m, d] = p.day.split("-"); return { x: p.x, label: `${Number(m)}/${Number(d)}` }; });
  return { past: path(past), future: path(future), todayPt, lowPt, zeroY, ticks };
});
</script>

<template>
  <Card class="shadow-xs">
    <CardHeader>
      <CardTitle class="text-sm">예상 잔액</CardTitle>
      <CardAction><span class="text-muted-foreground text-xs">실선 = 지금까지, 점선 = 예정</span></CardAction>
    </CardHeader>
    <CardContent>
      <svg :viewBox="`-12 0 584 ${H}`" class="w-full" role="img" aria-label="날짜별 예상 잔액 선 그래프">
        <line v-if="geo.zeroY !== null" x1="0" x2="560" :y1="geo.zeroY" :y2="geo.zeroY" class="stroke-destructive/50" stroke-dasharray="3 4" />
        <path v-if="geo.past" :d="geo.past" fill="none" class="stroke-foreground" stroke-width="2" stroke-linejoin="round" />
        <path v-if="geo.future" :d="geo.future" fill="none" class="stroke-muted-foreground" stroke-width="2" stroke-dasharray="5 5" stroke-linejoin="round" />
        <g v-if="geo.todayPt">
          <line :x1="geo.todayPt.x" :x2="geo.todayPt.x" y1="6" :y2="H - PAD_B" class="stroke-border" />
          <circle :cx="geo.todayPt.x" :cy="geo.todayPt.y" r="4" class="fill-foreground" />
        </g>
        <g v-if="geo.lowPt">
          <circle :cx="geo.lowPt.x" :cy="geo.lowPt.y" r="5" :class="geo.lowPt.balance < 0 ? 'fill-destructive' : 'fill-warning'" />
          <text :x="Math.min(Math.max(geo.lowPt.x, 40), 520)" :y="geo.lowPt.y - 12" text-anchor="middle" font-size="11" class="fill-foreground">{{ won(geo.lowPt.balance) }}</text>
        </g>
        <text v-for="t in geo.ticks" :key="t.label + t.x" :x="t.x" :y="H - 8" text-anchor="middle" font-size="11" class="fill-muted-foreground">{{ t.label }}</text>
      </svg>
    </CardContent>
  </Card>
</template>
