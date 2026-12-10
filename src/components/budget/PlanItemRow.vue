<script setup lang="ts">
import { ChevronDown, Trash2 } from "@lucide/vue";
import { computed, ref } from "vue";
import type { PlanItem } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dayLabel } from "@/lib/calendar";
import { won } from "@/lib/format";
import { BIZDAYS, REMINDS, remindDays, remindKey } from "@/lib/plan";
import { cn } from "@/lib/utils";

// 계획 항목 한 줄. 눌러서 펼치면 고칠 수 있다. 예산 화면의 고정비용·카드 안 항목·수입, 원리금 출납 화면이 같이 쓴다.
//  - fixed: 고정비용(결제처 선택: 통장 직접 출금 / 카드대금 안) · card: 카드대금 · income: 수입 · loan: 원리금(입금 계좌·알림)
const props = withDefaults(defineProps<{ item: PlanItem; variant: "fixed" | "card" | "income" | "loan"; cards?: PlanItem[]; startOpen?: boolean; nested?: boolean }>(), { cards: () => [], startOpen: false, nested: false });
const emit = defineEmits<{ remove: []; rename: [title: string] }>();

const open = ref(props.startOpen);
const parentTitle = computed({
  get: () => props.item.parent ?? "",
  set: (v: string) => {
    // 카드대금 안이면 알림 전용(잔액은 카드대금이 이미 뺀다), 통장 직접 출금이면 지출.
    props.item.parent = v || null;
    props.item.in_card = null;
    props.item.layer = "fixed";
    props.item.kind = v ? "info" : "expense";
  },
});
const when = computed(() => (props.item.repeat === "monthly" ? `매월 ${Number(props.item.date.slice(8, 10))}일` : props.item.date ? dayLabel(props.item.date) : ""));
const setRemind = (key: string) => { props.item.remind_days = remindDays(key); };
const setBizday = (v: string) => { props.item.bizday = v === "next" || v === "prev" ? v : null; };
const payTo = computed({ get: () => props.item.pay_to ?? "", set: (v: string) => { props.item.pay_to = v.trim() ? v : null; } });
const remindOptions = computed(() => {
  const key = remindKey(props.item.remind_days);
  return key === "" || REMINDS.some((r) => r.key === key) ? REMINDS : [...REMINDS, { key, label: `직접 지정 (${key.split(",").join("·")}일 전)` }];
});
const sel = "border-input bg-background h-9 w-full rounded-md border px-2 text-sm";
</script>

<template>
  <div :class="cn('rounded-lg', nested && 'ml-4 border-l pl-3')">
    <button type="button" class="hover:bg-accent/40 flex w-full touch-manipulation items-center gap-3 rounded-lg px-1 py-2.5 text-left" :aria-expanded="open" @click="open = !open">
      <span class="min-w-0 flex-1">
        <span class="block truncate text-sm font-medium">{{ item.title || "새 항목" }}</span>
        <span class="tabular text-muted-foreground block text-xs">{{ when }}</span>
      </span>
      <span class="tabular shrink-0 text-sm font-semibold">{{ won(Math.abs(item.amount)) }}</span>
      <ChevronDown :class="cn('text-muted-foreground size-4 shrink-0 transition-transform', open && 'rotate-180')" />
    </button>
    <div class="tl-fold" :data-open="open">
      <div class="tl-fold__inner">
        <div class="grid gap-3 px-1 pt-1 pb-3 sm:grid-cols-2 [&>*]:min-w-0">
          <div class="space-y-1.5 sm:col-span-2"><Label>이름</Label><Input :model-value="item.title" placeholder="이름" @update:model-value="(v) => (variant === 'card' ? emit('rename', String(v)) : (item.title = String(v)))" /></div>
          <div class="space-y-1.5"><Label>금액 (원)</Label><Input v-model.number="item.amount" type="number" inputmode="numeric" min="0" /></div>
          <div class="space-y-1.5"><Label>날짜</Label><Input v-model="item.date" type="date" class="w-full min-w-0" /></div>
          <div class="space-y-1.5">
            <Label>반복</Label>
            <select v-model="item.repeat" :class="sel"><option :value="null">한 번</option><option value="monthly">매월</option></select>
          </div>
          <div v-if="variant === 'fixed'" class="space-y-1.5">
            <Label>결제처</Label>
            <select v-model="parentTitle" :class="sel">
              <option value="">통장에서 직접 출금</option>
              <option v-for="c in cards" :key="c.title" :value="c.title">{{ c.title }} 안에 포함</option>
            </select>
          </div>
          <template v-if="variant === 'loan'">
            <div class="space-y-1.5 sm:col-span-2"><Label>입금 계좌</Label><Input v-model="payTo" placeholder="은행 계좌번호" /></div>
            <div class="space-y-1.5">
              <Label>미리 알림</Label>
              <select :value="remindKey(item.remind_days)" :class="sel" @change="setRemind(($event.target as HTMLSelectElement).value)">
                <option v-for="r in remindOptions" :key="r.key" :value="r.key">{{ r.key === "" ? "알림 없음" : r.label }}</option>
              </select>
            </div>
            <div class="space-y-1.5">
              <Label>영업일 보정</Label>
              <select :value="item.bizday ?? ''" :class="sel" @change="setBizday(($event.target as HTMLSelectElement).value)">
                <option v-for="b in BIZDAYS" :key="b.value" :value="b.value">{{ b.label }}</option>
              </select>
            </div>
          </template>
          <div class="flex justify-end sm:col-span-2"><Button variant="ghost" size="sm" class="text-destructive gap-1" @click="emit('remove')"><Trash2 class="size-4" />삭제</Button></div>
        </div>
      </div>
    </div>
  </div>
</template>
