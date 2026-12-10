<script setup lang="ts">
import { ChevronRight, Loader2Icon, TriangleAlert } from "@lucide/vue";
import { computed, onMounted, ref, shallowRef } from "vue";
import { useRouter } from "vue-router";
import { toast } from "vue-sonner";
import { getChecklist, setApproval } from "@/api/spend";
import type { CheckItem, Checklist, Plan } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { calendarEntries, dayLabel } from "@/lib/calendar";
import { monthRange, stateOf } from "@/lib/checklist";
import { kstDate } from "@/lib/cycle";
import { won } from "@/lib/format";
import { useBadges } from "@/stores/badges";
import { usePermissions } from "@/stores/permissions";

// 메인의 "오늘": 오늘 확인이 필요하거나 확인할 수 있는 출납, 오늘 나가는 예정(카드대금·고정비용)·들어오는 수입.
// 더 자세한 건 하위 화면(출납 체크리스트·예산)에서 본다.
const props = defineProps<{ plan: Plan | null }>();
const router = useRouter();
const perms = usePermissions();
const badges = useBadges();
const pad = (n: number) => String(n).padStart(2, "0");
const t = kstDate(new Date());
const today = `${t.y}-${pad(t.m)}-${pad(t.d)}`;
const tomorrow = (() => { const d = new Date(Date.UTC(t.y, t.m - 1, t.d + 1)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; })();

const list = shallowRef<Checklist | null>(null);
const pending = ref<Set<string>>(new Set());
const canCheck = computed(() => perms.can("checklist:read"));
const canApprove = computed(() => !!list.value?.simple && !!list.value?.can_approve && perms.can("checklist:approve"));

async function load() {
  if (!canCheck.value) return;
  try {
    // 이번 달과 지난 달(지난 달 말일 출금이 아직 확인 전일 수 있다)을 함께 본다.
    const prev = monthRange(`${t.m === 1 ? t.y - 1 : t.y}-${pad(t.m === 1 ? 12 : t.m - 1)}`);
    const cur = monthRange(`${t.y}-${pad(t.m)}`);
    list.value = await getChecklist(prev.from, cur.to);
  } catch { list.value = null; }
}
onMounted(load);

// 확인 전인 것 중 오늘까지 온 것: 지난 날짜 = 확인 필요, 오늘 = 오늘 확인.
const open = computed(() => (list.value?.items ?? []).filter((i) => !i.confirmed && i.actual <= today));
const overdue = computed(() => open.value.filter((i) => stateOf(i, today) === "overdue"));
const dueToday = computed(() => open.value.filter((i) => i.actual === today));
// 원리금은 위 출납 목록에 있으니 일정에서는 뺀다(캘린더 규칙대로 카드대금에 포함된 항목도 이미 빠져 있다).
const scheduled = computed(() => calendarEntries(props.plan, [], today, tomorrow, today).filter((e) => e.layer !== "spend" && e.layer !== "loan"));
const empty = computed(() => !overdue.value.length && !dueToday.value.length && !scheduled.value.length);

async function confirm(item: CheckItem) {
  if (!list.value) return;
  const before = list.value;
  pending.value = new Set([...pending.value, item.key]);
  list.value = { ...before, items: before.items.map((i) => (i.key === item.key ? { ...i, confirmed: true, approved_by_me: true } : i)) };
  try {
    await setApproval(item.key, true);
    toast.success("확인 완료했어요");
    void load();
    void badges.refresh(true);
  } catch (e) {
    list.value = before;
    toast.error(e instanceof Error ? e.message : "처리하지 못했어요");
  } finally {
    const next = new Set(pending.value); next.delete(item.key); pending.value = next;
  }
}
</script>

<template>
  <Card class="shadow-xs">
    <CardContent class="space-y-3 p-4">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-sm font-semibold">오늘 <span class="tabular text-muted-foreground font-normal">{{ dayLabel(today) }}</span></h2>
        <button v-if="canCheck" type="button" class="text-muted-foreground hover:text-foreground flex touch-manipulation items-center gap-0.5 text-xs" @click="router.push({ name: 'checklist' })">출납 체크리스트<ChevronRight class="size-3.5" /></button>
      </div>

      <ul v-if="overdue.length || dueToday.length" class="divide-y">
        <li v-for="i in [...overdue, ...dueToday]" :key="i.key" class="flex items-center gap-3 py-2">
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-1.5 truncate text-sm font-medium">{{ i.title }}<TriangleAlert v-if="stateOf(i, today) === 'overdue'" class="text-destructive size-3.5 shrink-0" /></span>
            <span :class="['tabular block text-xs', stateOf(i, today) === 'overdue' ? 'text-destructive' : 'text-muted-foreground']">{{ dayLabel(i.actual) }}</span>
          </span>
          <span class="tabular shrink-0 text-sm font-semibold">{{ won(i.amount) }}</span>
          <Button v-if="canApprove" size="sm" class="shrink-0 gap-1" :disabled="pending.has(i.key)" @click="confirm(i)"><Loader2Icon v-if="pending.has(i.key)" class="size-4 animate-spin" />확인 완료</Button>
        </li>
      </ul>

      <ul v-if="scheduled.length" class="divide-y">
        <li v-for="e in scheduled" :key="e.title + e.layer" class="flex items-center justify-between gap-3 py-2">
          <span class="min-w-0 truncate text-sm">{{ e.title }}</span>
          <span :class="['tabular shrink-0 text-sm', e.layer === 'income' ? 'text-success' : '']">{{ e.layer === "income" ? "+" : "−" }}{{ won(e.amount) }}</span>
        </li>
      </ul>

      <p v-if="empty" class="text-muted-foreground text-sm">오늘 확인할 것이 없어요.</p>
    </CardContent>
  </Card>
</template>
