<script setup lang="ts">
import { ChevronRight } from "@lucide/vue";
import { GroupedBar } from "@unovis/ts";
import { VisAxis, VisGroupedBar, VisXYContainer } from "@unovis/vue";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import type { DayRow } from "@/lib/aggregate";
import { won } from "@/lib/format";

const props = defineProps<{ rows: DayRow[]; unit?: "day" | "week"; canOpen?: boolean }>();

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
const longLabel = (day: string) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return `${m}/${d} (${WEEKDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`;
};
const isWeek = computed(() => props.unit === "week");
// 주별이면 `day`는 그 주의 월요일: "12/7 ~ 12/13"
const rangeLabel = (day: string) => {
  const end = new Date(Date.parse(`${day}T00:00:00Z`) + 6 * 86_400_000).toISOString().slice(0, 10);
  const [, m, d] = day.split("-");
  const [, em, ed] = end.split("-");
  return `${Number(m)}/${Number(d)} ~ ${Number(em)}/${Number(ed)}`;
};
const tipLabel = (day: string) => (isWeek.value ? rangeLabel(day) : longLabel(day));
const shortLabel = (day: string) => {
  const [, m, d] = day.split("-");
  return `${Number(m)}/${Number(d)}`;
};

// 막대를 누르면 고른다(툴팁으로 금액을 본다). 처음엔 가장 최근 날(오늘)이 골라져 있다. 이동은 아래 버튼으로 따로 한다.
const picked = ref<string | null>(null);
watch(() => props.unit, () => { picked.value = null; });
watch(() => props.rows, () => { if (picked.value && !props.rows.some((r) => r.day === picked.value)) picked.value = null; });
const selIndex = computed(() => {
  const i = props.rows.findIndex((r) => r.day === picked.value);
  return i >= 0 ? i : props.rows.length - 1;
});
const selected = computed(() => props.rows[selIndex.value] ?? null);

type Datum = { i: number; day: string; amount: number };
const data = computed<Datum[]>(() => props.rows.map((r, i) => ({ i, day: r.day, amount: r.amount })));

const config = { amount: { label: "지출", color: "var(--foreground)" } } satisfies ChartConfig;

// 아래 눈금: 8개 안팎만 보이게 솎되, 선택한 날은 항상 넣고 그 옆 눈금은 겹치지 않게 뺀다.
const xTicks = computed(() => {
  const n = props.rows.length;
  const step = Math.max(1, Math.ceil(n / 8));
  const sel = selIndex.value;
  const out: number[] = [];
  for (let i = 0; i < n; i += step) if (Math.abs(i - sel) * 2 >= step) out.push(i);
  if (sel >= 0) out.push(sel);
  return out.sort((a, b) => a - b);
});

const x = (d: Datum) => d.i;
// 기간이 막 시작해 막대가 한두 개뿐이면 막대가 차트 폭을 다 차지한다. 최소한의 칸 수를 잡아 두고(남는 칸은 비워 둔다) 막대 폭에 상한을 둔다.
// 지출이 거의 없을 땐 눈금이 0.001천처럼 이상해지지 않게 위쪽 끝을 3천 원 이상으로 둔다.
const yDomain = computed<[number, number | undefined]>(() => [0, props.rows.some((r) => r.amount >= 3000) ? undefined : 3000]);
const MIN_SLOTS = computed(() => (isWeek.value ? 4 : 7));
const xDomain = computed<[number, number]>(() => [-0.5, Math.max(props.rows.length, MIN_SLOTS.value) - 0.5]);
// 취소가 많아 하루 합계가 음수여도 막대는 0 아래로 내려가지 않게 한다(툴팁에는 실제 값).
const y = (d: Datum) => Math.max(0, d.amount);
// 선택이 바뀌면 새 함수가 되도록 computed로 만든다(같은 함수면 Unovis가 색을 다시 칠하지 않는다).
const color = computed(() => {
  const sel = selIndex.value;
  return (d: Datum) => (d.i === sel ? "var(--foreground)" : "color-mix(in oklab, var(--muted-foreground) 30%, transparent)");
});
const xFormat = (tick: number | Date) => shortLabel(props.rows[Math.round(Number(tick))]?.day ?? "");
const yFormat = (tick: number | Date) => { const n = Number(tick); return n === 0 ? "0" : n >= 10000 ? `${n / 10000}만` : `${n / 1000}천`; };

const emit = defineEmits<{ open: [day: string]; "update:unit": [unit: "day" | "week"] }>();
// 일별↔주별 전환 직후 잠깐 남아 있는 이전 막대는 지금 보는 단위에 없는 값이라 무시한다.
const select = (d: Datum) => { if (props.rows.some((r) => r.day === d.day)) picked.value = d.day; };
const events = { [GroupedBar.selectors.bar]: { click: select } };
const tooltip = (d: Datum) =>
  `<div class="bg-background text-foreground border rounded-lg px-2.5 py-1.5 text-xs shadow-md"><div class="text-muted-foreground">${tipLabel(d.day)}</div><div class="font-semibold tabular-nums">${won(d.amount)}</div></div>`;
const triggers = { [GroupedBar.selectors.bar]: tooltip };

// 선택한 날짜의 아래 글자를 굵게. Unovis는 눈금마다 글자 모양을 따로 못 줘서 그려진 뒤에 글자만 찾아 꾸민다.
const box = ref<HTMLElement | null>(null);
let observer: MutationObserver | null = null;
const emphasize = () => {
  const el = box.value;
  if (!el || !selected.value) return;
  const want = shortLabel(selected.value.day);
  for (const t of el.querySelectorAll<SVGTextElement>("[data-slot=chart] .tick text")) {
    const on = t.textContent?.trim() === want;
    // 차트 컨테이너가 눈금 글자 색을 !important로 정해 둬서 같은 힘으로 덮어쓴다.
    for (const [prop, value] of [["font-weight", "700"], ["fill", "var(--foreground)"], ["font-size", "13px"]] as const) {
      if (on) t.style.setProperty(prop, value, "important");
      else t.style.removeProperty(prop);
    }
  }
};
onMounted(() => {
  observer = new MutationObserver(emphasize);
  if (box.value) observer.observe(box.value, { childList: true, subtree: true });
  nextTick(emphasize);
});
onBeforeUnmount(() => observer?.disconnect());
watch([selIndex, () => props.rows], () => nextTick(emphasize));
</script>

<template>
  <Card class="h-full border-t pt-4">
    <CardHeader>
      <div class="flex items-center justify-between gap-2">
        <CardTitle class="text-sm">{{ isWeek ? "주별 지출" : "일별 지출" }}</CardTitle>
        <!-- 일별/주별 전환은 이 차트에만 걸리므로 차트 카드 안에 둔다. -->
        <Tabs :model-value="props.unit ?? 'day'" @update:model-value="(v) => emit('update:unit', v === 'week' ? 'week' : 'day')">
          <TabsList class="h-7"><TabsTrigger value="day" class="px-2 text-xs">일별</TabsTrigger><TabsTrigger value="week" class="px-2 text-xs">주별</TabsTrigger></TabsList>
        </Tabs>
      </div>
    </CardHeader>
    <CardContent>
      <div ref="box">
        <ChartContainer :config="config" class="aspect-auto h-[200px] w-full">
          <VisXYContainer :data="data" :padding="{ top: 10, left: 4, right: 4 }" :x-domain="xDomain" :y-domain="yDomain">
            <VisGroupedBar :x="x" :y="y" :color="color" :data-step="1" :bar-padding="0.25" :bar-max-width="28" :rounded-corners="4" :bar-min-height="3" :events="events" />
            <VisAxis type="x" :tick-values="xTicks" :tick-format="xFormat" :tick-line="false" :domain-line="false" :grid-line="false" />
            <VisAxis type="y" :num-ticks="3" :tick-format="yFormat" :tick-line="false" :domain-line="false" :grid-line="true" />
            <ChartTooltip :triggers="triggers" />
          </VisXYContainer>
        </ChartContainer>
      </div>
      <div v-if="!isWeek && selected && selected.amount > 0" class="mt-2 flex items-center justify-between gap-3 border-t pt-3">
        <span class="text-muted-foreground text-sm">{{ longLabel(selected.day) }}</span>
        <Button v-if="props.canOpen !== false" variant="outline" size="sm" class="h-8 gap-0.5 text-xs" @click="emit('open', selected.day)">결제 내역 보기<ChevronRight class="size-3.5" /></Button>
      </div>
    </CardContent>
  </Card>
</template>
