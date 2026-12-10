<script setup lang="ts">
import { ChevronDown, Plus, Trash2 } from "@lucide/vue";
import { computed, onMounted, ref } from "vue";
import { toast } from "vue-sonner";
import { getPlan, getRecommendation, putLimits, putPlan } from "@/api/spend";
import type { Plan, Recommendations, RecommendationItem } from "@/api/types";
import AppHeader from "@/components/AppHeader.vue";
import BudgetsSkeleton from "@/components/skeletons/BudgetsSkeleton.vue";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { balanceSeries, targetGap } from "@/lib/aggregate";
import { budgetChanges, budgetTotals, fillSuggested } from "@/lib/budget";
import { dayLabel } from "@/lib/calendar";
import { customPeriod, defaultRange, kstDate } from "@/lib/cycle";
import { fixedLabelNames, nextCycleFixedCosts } from "@/lib/fixedCosts";
import { won } from "@/lib/format";
import { BIZDAYS, emptyPlan, KINDS, newItem, normalizePlan, REMINDS, remindDays, remindKey, validatePlan } from "@/lib/plan";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/stores/permissions";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";
import { useBooted } from "@/ux/vue/useBooted";

// 예산 화면 = 카테고리 예산 + 돈 계획(기간·지금 남은 돈·목표 잔액·일정). 저장 버튼 하나가 바뀐 쪽을 모두 저장한다.
const perms = usePermissions();
const data = ref<Recommendations | null>(null);
const plan = ref<Plan>(emptyPlan());
const planSnapshot = ref("");
const loadedKept = ref<number | null>(null);
const targetOn = ref(false);
const fixedOpen = ref(false);
/** 계획을 마지막으로 불러온 시각 */
const planLoadedAt = ref<Date | null>(null);
const inputs = ref<Record<string, string>>({});
const loading = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);
// 뼈대는 첫 로딩에만 쓴다(래치). 저장 뒤 다시 받을 때 뼈대로 돌아가면 화면이 접혔다 펴져서 어색하다(design-system loading.md §1).
const booted = useBooted(() => !loading.value || !!error.value);

const canBudget = computed(() => perms.canAny(["budgets:read", "budgets:write"]));
const canWrite = computed(() => perms.can("budgets:write"));
const canPlan = computed(() => perms.can("plan:write"));
// 고정비용은 입력칸이 아니라 계획(일정)에서 읽는 참고 합계라서 예산 저장에 영향이 없다.
const showFixed = computed(() => perms.can("calendar:fixed"));
const needPlan = computed(() => canPlan.value || showFixed.value);

// 평균이 0이고 한도도 없는 카테고리는 보여 줄 것이 없다.
const items = computed(() => (data.value?.items ?? []).filter((i) => i.average_monthly > 0 || i.current_limit !== null));
// 예비비는 카테고리 줄 맨 끝에 붙는 한 줄이다(저장·합계 계산은 다른 카테고리와 같다).
const reserveItem = computed<RecommendationItem>(() => ({ category: "예비비", average_monthly: 0, suggested: data.value?.reserve_suggested ?? 0, current_limit: data.value?.reserve_current ?? null }));
const rows = computed(() => [...items.value, reserveItem.value]);
const totals = computed(() => budgetTotals(rows.value, inputs.value));
// 일정을 고치는 대로 고정비용·총액이 바뀐다(저장 전 값 기준).
const fixed = computed(() => {
  try { return nextCycleFixedCosts(plan.value, new Date()); } catch { return nextCycleFixedCosts(null, new Date()); }
});
const loadedTime = computed(() => (planLoadedAt.value ? planLoadedAt.value.toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: "numeric", minute: "2-digit", hour12: false }) : ""));
const budgetDirty = computed(() => budgetChanges(rows.value, inputs.value).changes.length > 0);
const planDirty = computed(() => {
  try { return JSON.stringify(normalizePlan(plan.value)) !== planSnapshot.value; } catch { return true; }
});
const hasChanges = computed(() => (canWrite.value && budgetDirty.value) || (canPlan.value && planDirty.value));

const periodStart = computed({ get: () => plan.value.period_start ?? "", set: (v) => { plan.value.period_start = v; } });
const periodEnd = computed({ get: () => plan.value.period_end ?? "", set: (v) => { plan.value.period_end = v; } });
const todayYmd = () => { const t = kstDate(new Date()); return `${t.y}-${String(t.m).padStart(2, "0")}-${String(t.d).padStart(2, "0")}`; };
// 금액 칸은 "지출"이어도 양수로 입력하고, 저장할 때 부호를 맞춘다(normalizePlan).
const nowKst = () => `${new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 19)}+09:00`;
const shown = (n: number) => Math.abs(n);
const asOf = computed(() => {
  const at = plan.value.balance_at;
  if (!at || plan.value.kept !== loadedKept.value) return "";
  const [d, t] = at.split("T");
  const [, m, day] = (d ?? "").split("-");
  return `${Number(m)}/${Number(day)} ${(t ?? "").slice(0, 5)} 기준`;
});

function applyPlan(saved: Plan | null) {
  plan.value = saved ? { ...saved, items: saved.items.map((i) => ({ ...i, repeat: i.repeat ?? null, amount: shown(i.amount) })), next_kept_note: saved.next_kept_note ?? "" } : emptyPlan();
  loadedKept.value = plan.value.kept;
  targetOn.value = (Number(plan.value.allowance_target) || 0) > 0;
  if (!plan.value.period_start || !plan.value.period_end) {
    const r = defaultRange(new Date(), plan.value.cycle_start_day);
    plan.value.period_start = r.start;
    plan.value.period_end = r.end;
  }
  try { planSnapshot.value = JSON.stringify(normalizePlan(plan.value)); } catch { planSnapshot.value = ""; }
}

async function load() {
  loading.value = true;
  error.value = null;
  try {
    const [rec, saved] = await Promise.all([
      canBudget.value ? getRecommendation() : Promise.resolve(null),
      needPlan.value ? getPlan().catch((e) => { toast.error(e instanceof Error ? e.message : "계획을 불러오지 못했어요."); return null; }) : Promise.resolve(null),
    ]);
    data.value = rec;
    if (rec) inputs.value = Object.fromEntries([...rec.items, { category: "예비비", current_limit: rec.reserve_current }].map((i) => [i.category, i.current_limit === null ? "" : String(i.current_limit)]));
    if (needPlan.value) applyPlan(saved);
    planLoadedAt.value = new Date();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const fill = () => { inputs.value = fillSuggested(rows.value, inputs.value); };

// 목표 잔액 켜기/끄기. 서버는 금액 하나만 저장하므로 "꺼짐"은 0으로 저장하고, 마지막 금액은 이 기기에 기억해 뒀다가 다시 켤 때 되돌린다.
const REMEMBER_KEY = "spend.targetAmount";
const readRemembered = (): number => { try { return Number(localStorage.getItem(REMEMBER_KEY)) || 0; } catch { return 0; } };
const remember = (n: number) => { try { localStorage.setItem(REMEMBER_KEY, String(n)); } catch { /* 기억하지 못해도 동작에는 지장 없다 */ } };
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

const problem = computed(() => (canPlan.value ? validatePlan(plan.value) : null));
// 미리보기: 결제 기록 없이 일정만 반영한 기간 끝 예상 잔액(기간·값이 올바를 때만)
const preview = computed(() => {
  if (!canPlan.value || problem.value) return null;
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
  if (saving.value) return;
  const b = budgetChanges(rows.value, inputs.value);
  if (canWrite.value && b.invalid) return void toast.error(`${b.invalid} 금액을 확인해 주세요(1원 이상 숫자)`);
  if (canPlan.value) {
    if (targetOn.value && !(Number(plan.value.allowance_target) > 0)) return void toast.error("목표 잔액 금액을 넣거나 스위치를 꺼 주세요.");
    const err = validatePlan(plan.value);
    if (err) return void toast.error(err);
  }
  saving.value = true;
  try {
    if (canWrite.value && b.changes.length) await putLimits(b.changes);
    if (canPlan.value && planDirty.value) {
      // 금액을 새로 입력했거나 처음이면 "지금 센 금액"으로 기준 시각을 갱신한다. 일정만 고친 때는 기준을 그대로 둔다.
      const next = normalizePlan(plan.value);
      if (!next.balance_at || next.kept !== loadedKept.value) next.balance_at = nowKst();
      await putPlan(next);
    }
    toast.success("저장했어요");
    await load();
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "저장하지 못했어요");
    await load();
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen">
    <AppHeader title="예산" back="analysis" />
    <main class="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <CrossfadeSwap :loading="!booted">
        <template #skeleton><BudgetsSkeleton :with-fixed="showFixed" :with-plan="canPlan" :rows="Math.max(rows.length, 6)" /></template>
        <p v-if="error" class="text-destructive text-sm">불러오지 못했어요: {{ error }}</p>
        <div v-else class="space-y-4">
          <template v-if="data">
            <Card class="shadow-xs">
              <CardContent class="space-y-1 p-4">
                <div class="text-muted-foreground text-xs">필요 예상 예산</div>
                <div class="tabular text-2xl font-semibold tracking-tight">{{ won(totals.needed) }}</div>
                <template v-if="showFixed">
                  <button type="button" class="block w-full touch-manipulation text-left" :aria-expanded="fixedOpen" @click="fixedOpen = !fixedOpen">
                    <span class="text-muted-foreground flex items-center gap-1 pt-3 text-xs">
                      <span class="min-w-0">고정비용<span v-if="fixed.items.length">({{ fixedLabelNames(fixed.items) }})</span></span>
                      <ChevronDown :class="cn('size-4 shrink-0 transition-transform', fixedOpen && 'rotate-180')" />
                    </span>
                    <span class="tabular block text-2xl font-semibold tracking-tight">{{ won(fixed.total) }}</span>
                  </button>
                  <div class="tl-fold" :data-open="fixedOpen">
                    <div class="tl-fold__inner">
                      <ul class="divide-y pt-2 text-sm">
                        <li v-for="r in fixed.rows" :key="r.title + r.date" class="flex items-baseline justify-between gap-3 py-2">
                          <span class="min-w-0"><span class="block truncate">{{ r.title }}</span><span class="tabular text-muted-foreground block text-xs">{{ dayLabel(r.date) }}</span></span>
                          <span class="tabular shrink-0 font-medium">{{ won(r.amount) }}</span>
                        </li>
                      </ul>
                      <div class="tabular text-muted-foreground pt-2 text-xs">{{ fixed.period.label }} 기준 · {{ loadedTime }} 불러옴</div>
                    </div>
                  </div>
                  <div class="py-3"><div class="border-t" /></div>
                  <div class="tabular text-2xl font-semibold tracking-tight">총 {{ won(totals.needed + fixed.total) }}</div>
                </template>
              </CardContent>
            </Card>
            <div v-if="canWrite" class="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" @click="fill">추천 금액으로 채우기</Button>
            </div>
            <Card class="shadow-xs">
              <CardContent class="divide-y p-0">
                <div v-for="i in items" :key="i.category" class="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 p-4 sm:grid-cols-[1fr_7rem_7rem_8rem]">
                  <div class="font-medium">{{ i.category }}</div>
                  <div class="text-muted-foreground tabular text-xs sm:order-2 sm:text-right"><span class="sm:hidden">월평균 </span>{{ i.average_monthly > 0 ? won(i.average_monthly) : "—" }}</div>
                  <div class="tabular text-xs sm:order-3 sm:text-right"><span class="text-muted-foreground sm:hidden">추천 </span>{{ i.suggested > 0 ? won(i.suggested) : "—" }}</div>
                  <Input
                    v-model="inputs[i.category]" type="text" inputmode="numeric" placeholder="한도 없음" :aria-label="`${i.category} 월 예산(원)`" :disabled="!canWrite"
                    class="tabular col-span-2 text-right sm:order-4 sm:col-span-1"
                  />
                </div>
                <div class="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 p-4 sm:grid-cols-[1fr_7rem_7rem_8rem]">
                  <div class="font-medium">예비비</div>
                  <div class="text-muted-foreground tabular text-xs sm:order-2 sm:text-right">—</div>
                  <div class="tabular text-xs sm:order-3 sm:text-right"><span class="text-muted-foreground sm:hidden">추천 </span>{{ reserveItem.suggested > 0 ? won(reserveItem.suggested) : "—" }}</div>
                  <Input
                    v-model="inputs['예비비']" type="text" inputmode="numeric" placeholder="한도 없음" aria-label="예비비 월 예산(원)" :disabled="!canWrite"
                    class="tabular col-span-2 text-right sm:order-4 sm:col-span-1"
                  />
                </div>
              </CardContent>
            </Card>
          </template>

          <template v-if="canPlan">
            <Card class="shadow-xs">
              <CardHeader><CardTitle class="text-sm">기본 금액</CardTitle></CardHeader>
              <CardContent class="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
                <div class="space-y-2"><Label for="ps">시작일</Label><Input id="ps" v-model="periodStart" type="date" required class="w-full min-w-0" /></div>
                <div class="space-y-2"><Label for="pe">종료일</Label><Input id="pe" v-model="periodEnd" type="date" required class="w-full min-w-0" /></div>
                <div class="space-y-2"><Label for="kept">지금 남은 돈 (원)</Label><Input id="kept" v-model.number="plan.kept" type="number" inputmode="numeric" min="0" /><p v-if="asOf" class="text-muted-foreground text-xs">{{ asOf }}</p></div>
                <div class="space-y-2">
                  <div class="flex items-center justify-between">
                    <Label for="target-on">목표 잔액</Label>
                    <Switch id="target-on" :model-value="targetOn" aria-label="목표 잔액 켜기" @update:model-value="toggleTarget" />
                  </div>
                  <Input v-if="targetOn" id="target" v-model.number="plan.allowance_target" type="number" inputmode="numeric" min="1" placeholder="원" aria-label="목표 잔액 (원)" />
                </div>
              </CardContent>
            </Card>

            <Card class="shadow-xs">
              <CardHeader><CardTitle class="text-sm">일정</CardTitle></CardHeader>
              <CardContent class="space-y-3">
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
                  <label class="text-muted-foreground col-span-3 flex items-center gap-2 text-xs sm:col-span-6"><input type="checkbox" :checked="!!item.checklist" class="size-4" @change="item.checklist = ($event.target as HTMLInputElement).checked || null" />출납 체크리스트에 올리기</label>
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
          </template>

          <div v-if="canWrite || canPlan" class="bg-muted flex flex-wrap items-center justify-between gap-3 rounded-lg p-4">
            <div v-if="canPlan" class="text-sm"><span class="text-muted-foreground">기간 끝 예상 잔액 (미리보기)</span><div class="tabular text-lg font-semibold">{{ preview === null ? "—" : won(preview) }}</div><div v-if="previewGap" :class="['text-xs', previewGap.reached ? 'text-success' : 'text-destructive']">{{ previewGap.reached ? `목표보다 ${won(previewGap.diff)} 많아요` : `목표까지 ${won(-previewGap.diff)} 부족해요` }}</div></div>
            <div class="ml-auto flex items-center gap-3">
              <span v-if="problem" class="text-destructive max-w-60 text-xs">{{ problem }}</span>
              <Button :disabled="saving || !!problem || !hasChanges" @click="save">{{ saving ? "저장 중…" : "저장" }}</Button>
            </div>
          </div>
        </div>
      </CrossfadeSwap>
    </main>
  </div>
</template>
