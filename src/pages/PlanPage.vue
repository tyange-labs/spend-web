<script setup lang="ts">
import { ArrowLeft, Plus, Trash2 } from "@lucide/vue";
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { toast } from "vue-sonner";
import { getPlan, putPlan } from "@/api/spend";
import type { Plan } from "@/api/types";
import { Button } from "@/components/ui/button";
import HeaderTools from "@/components/HeaderTools.vue";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import PlanSkeleton from "@/components/skeletons/PlanSkeleton.vue";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";
import Reveal from "@/ux/vue/Reveal.vue";
import { Switch } from "@/components/ui/switch";
import { balanceSeries, targetGap } from "@/lib/aggregate";
import { customPeriod, defaultRange, kstDate } from "@/lib/cycle";
import { won } from "@/lib/format";
import { BIZDAYS, emptyPlan, KINDS, newItem, normalizePlan, REMINDS, remindDays, remindKey, validatePlan } from "@/lib/plan";

const router = useRouter();
const plan = ref<Plan>(emptyPlan());
const periodStart = computed({ get: () => plan.value.period_start ?? "", set: (v) => { plan.value.period_start = v; } });
const periodEnd = computed({ get: () => plan.value.period_end ?? "", set: (v) => { plan.value.period_end = v; } });
const loading = ref(true);
const loadedKept = ref<number | null>(null);
const saving = ref(false);

const todayYmd = () => { const t = kstDate(new Date()); return `${t.y}-${String(t.m).padStart(2, "0")}-${String(t.d).padStart(2, "0")}`; };
// 금액 칸은 "지출"이어도 양수로 입력하고, 저장할 때 부호를 맞춘다(normalizePlan).
const nowKst = () => `${new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 19)}+09:00`;
const asOf = computed(() => {
  const at = plan.value.balance_at;
  if (!at || plan.value.kept !== loadedKept.value) return "";
  const [d, t] = at.split("T");
  const [, m, day] = (d ?? "").split("-");
  return `${Number(m)}/${Number(day)} ${(t ?? "").slice(0, 5)}에 센 금액이에요.`;
});
const shown = (n: number) => Math.abs(n);

onMounted(async () => {
  try {
    const saved = await getPlan();
    plan.value = saved ? { ...saved, items: saved.items.map((i) => ({ ...i, repeat: i.repeat ?? null, amount: shown(i.amount) })), next_kept_note: saved.next_kept_note ?? "" } : emptyPlan();
    loadedKept.value = plan.value.kept;
    targetOn.value = (Number(plan.value.allowance_target) || 0) > 0;
    if (!plan.value.period_start || !plan.value.period_end) {
      const r = defaultRange(new Date(), plan.value.cycle_start_day);
      plan.value.period_start = r.start;
      plan.value.period_end = r.end;
    }
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "불러오지 못했어요.");
  } finally {
    loading.value = false;
  }
});

// 목표 잔액 켜기/끄기. 서버는 금액 하나만 저장하므로 "꺼짐"은 0으로 저장하고, 마지막 금액은 이 기기에 기억해 뒀다가 다시 켤 때 되돌린다.
const REMEMBER_KEY = "spend.targetAmount";
const readRemembered = (): number => { try { return Number(localStorage.getItem(REMEMBER_KEY)) || 0; } catch { return 0; } };
const remember = (n: number) => { try { localStorage.setItem(REMEMBER_KEY, String(n)); } catch { /* 기억하지 못해도 동작에는 지장 없다 */ } };
const targetOn = ref(false);
function toggleTarget(on: boolean) {
  const current = Number(plan.value.allowance_target) || 0;
  if (on) {
    plan.value.allowance_target = current > 0 ? current : readRemembered();
    targetOn.value = true;
  } else {
    if (current > 0) remember(current);
    plan.value.allowance_target = 0;
    targetOn.value = false;
  }
}

const problem = computed(() => validatePlan(plan.value));
// 이 화면의 천장 미리보기: 남기는 금액 + 보유금 − 지출 일정 합
// 미리보기: 결제 기록 없이 일정만 반영한 기간 끝 예상 잔액(기간·값이 올바를 때만)
const preview = computed(() => {
  if (problem.value) return null;
  const n = normalizePlan(plan.value);
  if (!n.balance_at || n.kept !== loadedKept.value) n.balance_at = nowKst();
  const s = balanceSeries(n, [], customPeriod(n.period_start!, n.period_end!), todayYmd());
  return s.length ? s[s.length - 1]!.balance : null;
});

const previewGap = computed(() => (preview.value === null ? null : targetGap(preview.value, Number(plan.value.allowance_target) || 0)));

// 서버에 이미 있는 값이 선택지에 없으면(예: 2일 전) 그 값을 "직접 지정"으로 더해 보여 준다.
const remindOptions = (days: number[] | null | undefined) => {
  const key = remindKey(days);
  return key === "" || REMINDS.some((r) => r.key === key) ? REMINDS : [...REMINDS, { key, label: `직접 지정 (${key.split(",").join("·")}일 전)` }];
};
const setRemind = (item: { remind_days?: number[] | null }, key: string) => { item.remind_days = remindDays(key); };
const setBizday = (item: { bizday?: "next" | "prev" | null }, v: string) => { item.bizday = v === "next" || v === "prev" ? v : null; };

const add = () => plan.value.items.push(newItem(todayYmd()));
const remove = (i: number) => plan.value.items.splice(i, 1);

async function save() {
  if (targetOn.value && !(Number(plan.value.allowance_target) > 0)) return void toast.error("목표 잔액 금액을 넣거나 스위치를 꺼 주세요.");
  const err = validatePlan(plan.value);
  if (err) return void toast.error(err);
  saving.value = true;
  try {
    // 금액을 새로 입력했거나 처음이면 "지금 센 금액"으로 기준 시각을 갱신한다. 일정만 고친 때는 기준을 그대로 둔다.
    const next = normalizePlan(plan.value);
    if (!next.balance_at || next.kept !== loadedKept.value) next.balance_at = nowKst();
    const saved = await putPlan(next);
    if (saved) plan.value = { ...saved, items: saved.items.map((i) => ({ ...i, repeat: i.repeat ?? null, amount: shown(i.amount) })), next_kept_note: saved.next_kept_note ?? "" };
    toast.success("저장했어요.");
    await router.push({ name: "dashboard" });
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "저장하지 못했어요.");
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen">
    <header class="bg-background/80 sticky top-0 z-10 border-b backdrop-blur">
      <div class="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div class="flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="돌아가기" @click="router.push({ name: 'settings' })"><ArrowLeft class="size-4" /></Button>
        <h1 class="text-sm font-semibold">돈 계획</h1>
        </div>
        <HeaderTools />
      </div>
    </header>

    <main class="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <CrossfadeSwap :loading="loading">
        <template #skeleton><PlanSkeleton /></template>
        <div class="space-y-4">
        <Reveal :index="0">
        <Card class="shadow-xs">
          <CardHeader>
            <CardTitle class="text-sm">기본 금액</CardTitle>
            <CardDescription>보는 기간과 지금 남은 돈만 정하면 돼요. 저장한 시각 이후의 결제가 들어올 때마다 이 금액에서 자동으로 빠져요. 값은 서버에만 저장돼요.</CardDescription>
          </CardHeader>
          <CardContent class="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
            <div class="space-y-2"><Label for="ps">시작일</Label><Input id="ps" v-model="periodStart" type="date" required class="w-full min-w-0" /></div>
            <div class="space-y-2"><Label for="pe">종료일</Label><Input id="pe" v-model="periodEnd" type="date" required class="w-full min-w-0" /></div>
            <div class="space-y-2"><Label for="kept">지금 남은 돈 (원)</Label><Input id="kept" v-model.number="plan.kept" type="number" inputmode="numeric" min="0" /><p v-if="asOf" class="text-muted-foreground text-xs">{{ asOf }} 금액을 바꾸면 기준 시각이 지금으로 바뀌어요.</p></div>
            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <Label for="target-on">목표 잔액</Label>
                <Switch id="target-on" :model-value="targetOn" aria-label="목표 잔액 켜기" @update:model-value="toggleTarget" />
              </div>
              <template v-if="targetOn">
                <Input id="target" v-model.number="plan.allowance_target" type="number" inputmode="numeric" min="1" placeholder="원" aria-label="목표 잔액 (원)" />
                <p class="text-muted-foreground text-xs">종료일에 남기고 싶은 돈이에요.</p>
              </template>
              <p v-else class="text-muted-foreground text-xs">꺼져 있어요. 켜면 목표 금액과 예상 잔액을 비교해 줘요.</p>
            </div>
          </CardContent>
        </Card>
        </Reveal>

        <Reveal :index="1">
        <Card class="shadow-xs">
          <CardHeader>
            <CardTitle class="text-sm">일정</CardTitle>
            <CardDescription>"지출"은 빼고 "입금"은 더해서 예상 잔액을 그려요. "매월"은 첫 날짜의 일(日)에 매달 생기고, 짧은 달은 말일이에요. 금액은 양수로 넣으면 저장할 때 부호를 맞춰요. "미리 알림"은 실제 출금일(영업일 보정 후)의 며칠 전 오전 9시 이후에 텔레그램으로 알려 줘요. 다른 계좌에서 나가는 대출 원리금은 종류를 "알림"으로 두면 잔액 계산에 영향이 없어요.</CardDescription>
          </CardHeader>
          <CardContent class="space-y-3">
            <p v-if="plan.items.length === 0" class="text-muted-foreground text-sm">등록한 수입/지출이 없어요.</p>
            <div v-for="(item, i) in plan.items" :key="i" class="grid grid-cols-[1.6fr_1fr_1fr] gap-2 rounded-lg border p-3 [&>*]:min-w-0 sm:grid-cols-[8.5rem_1fr_7rem_5.5rem_5.5rem_auto] sm:items-center">
              <Input v-model="item.date" type="date" aria-label="날짜" class="col-span-2 w-full min-w-0 sm:col-span-1" />
              <Button variant="ghost" size="icon" aria-label="일정 삭제" class="justify-self-end sm:order-last" @click="remove(i)"><Trash2 class="size-4" /></Button>
              <Input v-model="item.title" placeholder="이름 (예: 카드 결제)" aria-label="이름" class="col-span-3 sm:col-span-1" />
              <Input v-model.number="item.amount" type="number" inputmode="numeric" min="0" placeholder="금액" aria-label="금액" />
              <select v-model="item.kind" aria-label="종류" class="border-input bg-background h-9 w-full rounded-md border px-2 text-sm">
                <option v-for="k in KINDS" :key="k.value" :value="k.value">{{ k.label }}</option>
              </select>
              <select v-model="item.repeat" aria-label="반복" class="border-input bg-background h-9 w-full rounded-md border px-2 text-sm">
                <option :value="null">한 번</option>
                <option value="monthly">매월</option>
              </select>
              <label class="text-muted-foreground col-span-3 flex items-center gap-2 text-xs sm:col-span-6"><input type="checkbox" :checked="!!item.checklist" class="size-4" @change="item.checklist = ($event.target as HTMLInputElement).checked || null" />출납 체크리스트에 올리기 (두 사람이 출금을 확인해야 확정)</label>
              <div class="col-span-3 grid grid-cols-2 gap-2 sm:col-span-6">
                <select :value="remindKey(item.remind_days)" aria-label="미리 알림" class="border-input bg-background h-9 w-full rounded-md border px-2 text-sm" @change="setRemind(item, ($event.target as HTMLSelectElement).value)">
                  <option v-for="r in remindOptions(item.remind_days)" :key="r.key" :value="r.key">{{ r.key === "" ? "미리 알림 없음" : r.label }}</option>
                </select>
                <select :value="item.bizday ?? ''" aria-label="영업일 보정" class="border-input bg-background h-9 w-full rounded-md border px-2 text-sm" @change="setBizday(item, ($event.target as HTMLSelectElement).value)">
                  <option v-for="b in BIZDAYS" :key="b.value" :value="b.value">{{ b.label }}</option>
                </select>
              </div>
            </div>
            <Button variant="outline" size="sm" @click="add"><Plus class="mr-1 size-4" />수입/지출 추가</Button>
          </CardContent>
        </Card>
        </Reveal>

        <div class="bg-muted flex flex-wrap items-center justify-between gap-3 rounded-lg p-4">
          <div class="text-sm"><span class="text-muted-foreground">기간 끝 예상 잔액 (미리보기)</span><div class="tabular text-lg font-semibold">{{ preview === null ? "—" : won(preview) }}</div><div v-if="previewGap" :class="['text-xs', previewGap.reached ? 'text-success' : 'text-destructive']">{{ previewGap.reached ? `목표보다 ${won(previewGap.diff)} 많아요` : `목표까지 ${won(-previewGap.diff)} 부족해요` }}</div></div>
          <div class="flex items-center gap-3">
            <span v-if="problem" class="text-destructive max-w-60 text-xs">{{ problem }}</span>
            <Button :disabled="saving || !!problem" @click="save">{{ saving ? "저장 중…" : "저장" }}</Button>
          </div>
        </div>
        </div>
      </CrossfadeSwap>
    </main>
  </div>
</template>
