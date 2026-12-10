<script setup lang="ts">
import { Donut } from "@unovis/ts";
import { VisDonut, VisSingleContainer } from "@unovis/vue";
import { computed } from "vue";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import type { CategoryTotal } from "@/lib/aggregate";
import { won } from "@/lib/format";

const props = defineProps<{ rows: CategoryTotal[]; rangeLabel: string }>();

// 라이트·다크 모두에서 구분되는 색. 같은 카테고리는 기간이 바뀌어도 같은 색이 되게 이름으로 정한다.
const PALETTE = ["#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#a855f7", "#14b8a6", "#ec4899", "#84cc16", "#64748b"];
const FIXED: Record<string, number> = { 편의점: 0, 카페: 1, 커피: 1, 배달: 2, 쇼핑: 3, 외식: 4, 택시: 5, 의료: 6, 구독: 7, 간편결제: 8, 미분류: 9, 교통: 5 };
const colorOf = (category: string) => {
  const fixed = FIXED[category];
  if (fixed !== undefined) return PALETTE[fixed]!;
  let h = 0;
  for (const ch of category) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return PALETTE[h % PALETTE.length]!;
};

const total = computed(() => props.rows.reduce((s, r) => s + r.used, 0));
const config = { used: { label: "지출" } } satisfies ChartConfig;
const value = (d: CategoryTotal) => d.used;
const color = (d: CategoryTotal) => colorOf(d.category);
const tooltip = (d: { data: CategoryTotal }) =>
  `<div class="bg-background text-foreground border rounded-lg px-2.5 py-1.5 text-xs shadow-md"><div class="flex items-center gap-1.5"><span style="background:${colorOf(d.data.category)}" class="inline-block size-2 rounded-full"></span><span class="font-medium">${d.data.category}</span><span class="text-muted-foreground">${d.data.count}건</span></div><div class="font-semibold tabular-nums">${won(d.data.used)}</div></div>`;
const triggers = { [Donut.selectors.segment]: tooltip };
</script>

<template>
  <Card class="h-full border-t pt-4">
    <CardHeader>
      <CardTitle class="text-sm">카테고리별 소비</CardTitle>
      <CardAction><span class="tabular text-muted-foreground text-xs">{{ rangeLabel }}</span></CardAction>
    </CardHeader>
    <CardContent class="flex flex-1 flex-col justify-center">
      <p v-if="rows.length === 0" class="text-muted-foreground text-sm">이 기간에 쓴 내역이 없어요.</p>
      <div v-else class="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
        <ChartContainer :config="config" class="aspect-square h-44 w-44 shrink-0 [--vis-donut-segment-stroke-color:var(--card)] [--vis-dark-donut-segment-stroke-color:var(--card)] [--vis-donut-central-label-font-size:15px] [--vis-donut-central-label-font-weight:600] [--vis-donut-central-label-text-color:var(--foreground)] [--vis-donut-central-sub-label-font-size:11px] [--vis-donut-central-sub-label-text-color:var(--muted-foreground)]">
          <VisSingleContainer :data="rows" :margin="{ top: 4, bottom: 4, left: 4, right: 4 }">
            <VisDonut :value="value" :color="color" :arc-width="24" :pad-angle="0.02" :corner-radius="3" :show-background="false" :central-label="won(total)" central-sub-label="합계" />
            <ChartTooltip :triggers="triggers" />
          </VisSingleContainer>
        </ChartContainer>
        <ul class="w-full min-w-0 flex-1 space-y-2.5">
          <li v-for="c in rows" :key="c.category" class="flex items-center gap-2 text-sm">
            <span class="size-2.5 shrink-0 rounded-full" :style="{ background: colorOf(c.category) }" />
            <span class="font-medium">{{ c.category }}</span>
            <span class="text-muted-foreground text-xs">{{ c.count }}건</span>
            <span class="tabular ml-auto font-medium">{{ won(c.used) }}</span>
          </li>
        </ul>
      </div>
    </CardContent>
  </Card>
</template>
