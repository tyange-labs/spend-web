<script setup lang="ts">
import { useBadges } from "@/stores/badges";
import { usePermissions } from "@/stores/permissions";

import { Check, ChevronLeft, ChevronRight, Circle, Copy, Loader2Icon, Square, SquareCheck, TriangleAlert } from "@lucide/vue";
import { computed, onMounted, ref, shallowRef } from "vue";

import { toast } from "vue-sonner";
import { getChecklist, setApproval } from "@/api/spend";
import type { CheckItem, Checklist } from "@/api/types";
import AppHeader from "@/components/AppHeader.vue";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { dayLabel, monthTitle, shiftMonth } from "@/lib/calendar";
import { copyText } from "@/lib/clipboard";
import { depositText, monthRange, stateOf, summarize } from "@/lib/checklist";
import { kstDate } from "@/lib/cycle";
import { won } from "@/lib/format";
import { cn } from "@/lib/utils";

const pad = (n: number) => String(n).padStart(2, "0");
const t = kstDate(new Date());
const today = `${t.y}-${pad(t.m)}-${pad(t.d)}`;
const month = ref(today.slice(0, 7));
const data = shallowRef<Checklist | null>(null);
const perms = usePermissions();
const badges = useBadges();
const loading = ref(true);
const error = ref<string | null>(null);
const busy = ref<string | null>(null);
/** 서버 응답을 기다리는 회차(화면은 이미 바뀌었고, 줄 옆에 돌아가는 표시를 보인다) */
const pending = ref<Set<string>>(new Set());

/** `silent`이면 목록을 흐리게 하지 않고 조용히 다시 받는다(낙관적 갱신 뒤 서버 값으로 맞출 때). */
async function load(silent = false) {
  if (!silent) loading.value = true;
  error.value = null;
  try {
    const r = monthRange(month.value);
    data.value = await getChecklist(r.from, r.to);
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);
const go = (d: number) => { month.value = shiftMonth(month.value, d); load(); };

const items = computed(() => data.value?.items ?? []);
const sum = computed(() => summarize(items.value, today));

async function toggle(item: CheckItem) {
  busy.value = item.key;
  try {
    await setApproval(item.key, !item.approved_by_me);
    await load();
    void badges.refresh(true);
    toast.success(data.value?.simple ? (item.approved_by_me ? "체크를 풀었어요" : "체크했어요") : item.approved_by_me ? "승인을 거뒀어요" : "승인했어요");
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "처리하지 못했어요");
  } finally {
    busy.value = null;
  }
}
// 선택: 체크박스로 고른 회차에 복사·확인 완료를 한꺼번에 적용한다.
const selected = ref<Set<string>>(new Set());
const picked = computed(() => items.value.filter((i) => selected.value.has(i.key)));
const allSelected = computed(() => items.value.length > 0 && picked.value.length === items.value.length);
const canApprove = computed(() => !!data.value?.can_approve && perms.can("checklist:approve"));
function pick(key: string) {
  const next = new Set(selected.value);
  if (next.has(key)) next.delete(key); else next.add(key);
  selected.value = next;
}
const pickAll = () => { selected.value = allSelected.value ? new Set() : new Set(items.value.map((i) => i.key)); };
async function copy() {
  const text = depositText(picked.value);
  if (!text) return;
  if (await copyText(text)) toast.success("입금 안내를 복사했어요");
  else toast.error("복사하지 못했어요");
}
/** 선택 중 확인 전이 하나라도 있으면 그것들을 확인 완료로, 모두 확인된 상태면 확인을 취소한다. */
const confirmLabel = computed(() => (picked.value.some((i) => !i.confirmed) ? "확인 완료" : "확인 취소"));
async function confirmPicked() {
  const approve = picked.value.some((i) => !i.confirmed);
  const targets = picked.value.filter((i) => i.confirmed !== approve);
  const keys = new Set(targets.map((i) => i.key));
  // 화면을 먼저 바꾼다(서버 응답을 기다리면 모바일 회선에서 눈에 띄게 느리다). 실패하면 서버 값으로 되돌린다.
  if (data.value) data.value = { ...data.value, items: data.value.items.map((i) => (keys.has(i.key) ? { ...i, confirmed: approve, approved_by_me: approve } : i)) };
  selected.value = new Set();
  busy.value = "bulk";
  pending.value = keys;
  try {
    await Promise.all(targets.map((i) => setApproval(i.key, approve)));
    toast.success(approve ? "확인 완료했어요" : "확인을 취소했어요");
    void load(true);
    void badges.refresh(true);
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "처리하지 못했어요");
    await load(true);
  } finally {
    busy.value = null;
    pending.value = new Set();
  }
}
const stateText = { done: "확정", overdue: "확인 필요", waiting: "오늘", upcoming: "예정" } as const;
</script>

<template>
  <div class="min-h-screen">
    <AppHeader title="출납 체크리스트" />

    <main class="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <div class="flex items-center justify-center gap-1">
        <Button variant="ghost" size="icon" aria-label="이전 달" @click="go(-1)"><ChevronLeft class="size-4" /></Button>
        <span class="tabular min-w-28 text-center text-sm font-medium">{{ monthTitle(month) }}</span>
        <Button variant="ghost" size="icon" aria-label="다음 달" @click="go(1)"><ChevronRight class="size-4" /></Button>
      </div>

      <div v-if="error" class="border-destructive/40 bg-destructive/5 text-destructive rounded-lg border p-4 text-sm">
        불러오지 못했어요: {{ error }}
        <Button variant="outline" size="sm" class="ml-3" @click="load()">다시 시도</Button>
      </div>

      <div v-if="items.length && !data?.simple" class="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <div class="text-muted-foreground text-xs">이번 달 체크</div>
          <div class="tabular text-lg font-semibold">{{ sum.confirmed }} / {{ sum.total }}건 <span class="text-muted-foreground text-sm font-normal">· {{ won(sum.confirmedAmount) }} / {{ won(sum.amount) }}</span></div>
        </div>
        <div v-if="sum.overdue" class="text-destructive flex items-center gap-1.5 text-sm"><TriangleAlert class="size-4" />확인이 필요한 건 {{ sum.overdue }}건</div>
        <div v-else-if="sum.confirmed === sum.total" class="text-success text-sm">모두 확정됐어요</div>
      </div>

      <p v-if="data && !data.simple && !data.can_approve" class="text-muted-foreground bg-muted rounded-lg p-3 text-xs">이 키는 승인자로 등록되지 않아 목록만 볼 수 있어요.</p>

      <div v-if="data?.simple && items.length" class="flex items-center justify-between gap-2 px-1">
        <button type="button" class="hover:bg-accent/40 -ml-1 flex items-center gap-2 rounded-md px-1 py-1 text-sm" @click="pickAll">
          <SquareCheck v-if="allSelected" class="text-primary size-5" /><Square v-else class="text-muted-foreground size-5" />전체
        </button>
        <div class="flex gap-2">
          <Button variant="outline" size="icon" aria-label="입금 계좌와 금액 복사" :disabled="!picked.length" @click="copy"><Copy class="size-4" /></Button>
          <Button size="sm" :variant="confirmLabel === '확인 취소' ? 'outline' : 'default'" :disabled="!picked.length || !canApprove || busy === 'bulk'" @click="confirmPicked"><Loader2Icon v-if="busy === 'bulk'" class="size-4 animate-spin" />{{ busy === "bulk" ? "처리 중" : confirmLabel }}</Button>
        </div>
      </div>

      <ul v-if="data?.simple" :class="cn('divide-y transition-opacity', loading && 'opacity-60')">
        <li v-for="i in items" :key="i.key">
          <button type="button" class="hover:bg-accent/40 flex w-full touch-manipulation items-center gap-3 rounded-lg px-1 py-3 text-left" @click="pick(i.key)">
            <SquareCheck v-if="selected.has(i.key)" class="text-primary size-5 shrink-0" /><Square v-else class="text-muted-foreground size-5 shrink-0" />
            <span class="min-w-0 flex-1">
              <span :class="cn('flex items-center gap-1.5 font-medium', i.confirmed && 'text-muted-foreground line-through')">{{ i.title }}<Loader2Icon v-if="pending.has(i.key)" class="text-muted-foreground size-4 shrink-0 animate-spin no-underline" /><Check v-else-if="i.confirmed" class="text-success size-4 shrink-0 no-underline" /></span>
              <span :class="cn('tabular block text-xs', !i.confirmed && stateOf(i, today) === 'overdue' ? 'text-destructive' : 'text-muted-foreground')">{{ dayLabel(i.actual) }}</span>
            </span>
            <span :class="cn('tabular shrink-0 font-semibold', i.confirmed && 'text-muted-foreground')">{{ won(i.amount) }}</span>
          </button>
        </li>
      </ul>

      <ul v-else :class="cn('space-y-2 transition-opacity', loading && 'opacity-60')">
        <li v-for="i in items" :key="i.key">
          <Card :class="cn(i.confirmed && 'border-success/40')">
            <CardContent class="space-y-3 p-4">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-medium">{{ i.title }}</span>
                    <span :class="cn('rounded-full border px-2 py-0.5 text-[11px]', stateOf(i, today) === 'done' && 'border-success/50 text-success', stateOf(i, today) === 'overdue' && 'border-destructive/50 text-destructive')">{{ stateText[stateOf(i, today)] }}</span>
                  </div>
                  <div class="text-muted-foreground tabular text-xs">{{ dayLabel(i.actual) }}<template v-if="i.nominal !== i.actual"> · 표시 {{ dayLabel(i.nominal) }}에서 영업일로 밀림</template></div>
                </div>
                <div class="tabular shrink-0 text-right font-semibold">{{ won(i.amount) }}</div>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap gap-3 text-sm">
                  <span v-for="a in i.approvals" :key="a.label" :class="cn('flex items-center gap-1', a.at ? 'text-success' : 'text-muted-foreground')">
                    <Check v-if="a.at" class="size-4" /><Circle v-else class="size-3.5" />{{ a.label }}
                  </span>
                </div>
                <Button v-if="data?.can_approve && perms.can('checklist:approve')" size="sm" :variant="i.approved_by_me ? 'outline' : 'default'" :disabled="busy === i.key" @click="toggle(i)">{{ i.approved_by_me ? "내 승인 취소" : "출금 확인했어요" }}</Button>
              </div>
            </CardContent>
          </Card>
        </li>
      </ul>
      <p v-if="!loading && !items.length && !error" class="text-muted-foreground py-8 text-center text-sm">이 달에 확인할 출납이 없어요. 계획 화면에서 일정의 "출납 체크리스트"를 켜 주세요.</p>
    </main>
  </div>
</template>
