<script setup lang="ts">
import { ChevronDown, ChevronRight, Plus } from "@lucide/vue";
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { toast } from "vue-sonner";
import { getRecommendation, getSpends, putLimits } from "@/api/spend";
import type { PlanItem, Recommendations, RecommendationItem } from "@/api/types";
import AppHeader from "@/components/AppHeader.vue";
import PlanItemRow from "@/components/budget/PlanItemRow.vue";
import BudgetsSkeleton from "@/components/skeletons/BudgetsSkeleton.vue";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { targetGap } from "@/lib/aggregate";
import { budgetChanges, budgetTotals, fillSuggested } from "@/lib/budget";
import { fixedLabelNames, periodFixedCosts } from "@/lib/fixedCosts";
import { periodOf } from "@/lib/cycle";
import { won } from "@/lib/format";
import { cardBreakdown, groupPlan } from "@/lib/planGroups";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/stores/permissions";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";
import { useBooted } from "@/ux/vue/useBooted";
import { usePlanEditor } from "@/usePlanEditor";

// 예산 화면 = 이 주기의 예산. ① 주기(기간·지금 남은 돈·목표) ② 필요 예상 예산 ③ 카테고리 예산 ④ 고정비용(카드대금 안에 포함된 항목은 카드대금 아래에 묶음) ⑤ 수입.
// 원리금 출납은 예산이 아니라 따로 다루므로 하위 화면(`/budgets/loans`)으로 뺐다.
const perms = usePermissions();
const router = useRouter();
const ed = usePlanEditor();
const data = ref<Recommendations | null>(null);
const inputs = ref<Record<string, string>>({});
const loading = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);
const cycleOpen = ref(false);
// 뼈대는 첫 로딩에만 쓴다(래치). 저장 뒤 다시 받을 때 뼈대로 돌아가면 화면이 접혔다 펴져서 어색하다(design-system loading.md §1).
const booted = useBooted(() => !loading.value || !!error.value);

const canBudget = computed(() => perms.canAny(["budgets:read", "budgets:write"]));
const canWrite = computed(() => perms.can("budgets:write"));
const canPlan = computed(() => perms.can("plan:write"));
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
  try { return periodFixedCosts(ed.plan.value, new Date()); } catch { return periodFixedCosts(null, new Date()); }
});
const groups = computed(() => groupPlan(ed.plan.value.items));
const cardItems = computed(() => groups.value.cards.map((c) => c.card));
const loanTotal = computed(() => groups.value.loan.reduce((s, i) => s + Math.abs(i.amount), 0));
const periodStart = computed({ get: () => ed.plan.value.period_start ?? "", set: (v: string) => { ed.plan.value.period_start = v; } });
const periodEnd = computed({ get: () => ed.plan.value.period_end ?? "", set: (v: string) => { ed.plan.value.period_end = v; } });
// 앞으로 쓸 변동 지출: 카테고리 예산 합(예비비 포함)에서 이 기간에 이미 쓴 결제(센 시각 이후)를 뺀 값. 쓸수록 줄고, 예산을 넘겨 쓰면 0이다.
const spentSince = ref(0);
const remainingBudget = computed(() => Math.max(0, totals.value.needed - spentSince.value));
const parts = computed(() => ed.previewParts.value);
const projected = computed(() => (parts.value ? parts.value.end - remainingBudget.value : null));
const projectedGap = computed(() => (projected.value === null ? null : targetGap(projected.value, Number(ed.plan.value.allowance_target) || 0)));
const breakdownOpen = ref(false);
const budgetDirty = computed(() => budgetChanges(rows.value, inputs.value).changes.length > 0);
const hasChanges = computed(() => (canWrite.value && budgetDirty.value) || (canPlan.value && ed.dirty.value));
const periodLabel = computed(() => {
  const s = ed.plan.value.period_start, e = ed.plan.value.period_end;
  if (!s || !e) return "";
  const f = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  return `${f(s)} ~ ${f(e)}`;
});
// 이미 지나간 한 번짜리 항목은 접어 둔다.
const isPast = (i: PlanItem) => i.repeat !== "monthly" && !!ed.plan.value.period_start && i.date < ed.plan.value.period_start;
const split = (list: PlanItem[]) => ({ now: list.filter((i) => !isPast(i)), past: list.filter(isPast) });
const fixedSplit = computed(() => split(groups.value.fixed));
const incomeSplit = computed(() => split(groups.value.income));
const fresh = new WeakSet<PlanItem>();

async function load() {
  loading.value = true;
  error.value = null;
  try {
    const [rec] = await Promise.all([
      canBudget.value ? getRecommendation() : Promise.resolve(null),
      needPlan.value ? ed.load().catch((e) => { toast.error(e instanceof Error ? e.message : "계획을 불러오지 못했어요."); }) : Promise.resolve(),
    ]);
    data.value = rec;
    spentSince.value = 0;
    if (canPlan.value && ed.plan.value.period_start && ed.plan.value.period_end) {
      try {
        const at = ed.plan.value.balance_at ?? "";
        const list = await getSpends(periodOf(ed.plan.value, new Date()));
        spentSince.value = list.filter((s) => s.amount > 0 && (!at || s.spent_at > at)).reduce((a, s) => a + s.amount, 0);
      } catch { /* 결제를 못 받으면 쓴 돈 0으로 본다(권한 없는 키 등) */ }
    }
    if (rec) inputs.value = Object.fromEntries([...rec.items, { category: "예비비", current_limit: rec.reserve_current }].map((i) => [i.category, i.current_limit === null ? "" : String(i.current_limit)]));
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const fill = () => { inputs.value = fillSuggested(rows.value, inputs.value); };
const mark = (item: PlanItem) => { fresh.add(item); return item; };
const addFixed = () => mark(ed.add({ kind: "expense", layer: "fixed", repeat: "monthly" }));
const addChild = (card: PlanItem) => mark(ed.add({ kind: "info", layer: "fixed", repeat: "monthly", parent: card.title, date: card.date }));
const addCard = () => mark(ed.add({ kind: "expense", layer: "card", repeat: "monthly", title: "" }));
const addIncome = () => mark(ed.add({ kind: "income", layer: "income", repeat: null }));
const jumpToFixed = () => document.getElementById("fixed-costs")?.scrollIntoView({ behavior: "smooth", block: "start" });

async function save() {
  if (saving.value) return;
  const b = budgetChanges(rows.value, inputs.value);
  if (canWrite.value && b.invalid) return void toast.error(`${b.invalid} 금액을 확인해 주세요(1원 이상 숫자)`);
  if (canPlan.value) {
    const err = ed.check();
    if (err) return void toast.error(err);
  }
  saving.value = true;
  try {
    if (canWrite.value && b.changes.length) await putLimits(b.changes);
    if (canPlan.value) await ed.save();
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
          <!-- ① 주기 -->
          <Card v-if="canPlan" class="shadow-xs">
            <CardContent class="p-0">
              <button type="button" class="flex w-full touch-manipulation items-center gap-3 p-4 text-left" :aria-expanded="cycleOpen" @click="cycleOpen = !cycleOpen">
                <span class="min-w-0 flex-1">
                  <span class="tabular block text-2xl font-semibold tracking-tight">{{ periodLabel }}</span>
                  <span class="text-muted-foreground tabular block text-xs">지금 남은 돈 {{ won(ed.plan.value.kept) }} · {{ ed.targetOn.value ? `목표 ${won(Number(ed.plan.value.allowance_target) || 0)}` : "목표 없음" }}</span>
                </span>
                <ChevronDown :class="cn('text-muted-foreground size-4 shrink-0 transition-transform', cycleOpen && 'rotate-180')" />
              </button>
              <div class="tl-fold" :data-open="cycleOpen">
                <div class="tl-fold__inner">
                  <div class="grid gap-4 border-t p-4 sm:grid-cols-2 [&>*]:min-w-0">
                    <div class="space-y-2"><Label for="ps">시작일</Label><Input id="ps" v-model="periodStart" type="date" required class="w-full min-w-0" /></div>
                    <div class="space-y-2"><Label for="pe">종료일</Label><Input id="pe" v-model="periodEnd" type="date" required class="w-full min-w-0" /></div>
                    <div class="space-y-2"><Label for="kept">지금 남은 돈 (원)</Label><Input id="kept" v-model.number="ed.plan.value.kept" type="number" inputmode="numeric" min="0" /><p v-if="ed.asOf.value" class="text-muted-foreground text-xs">{{ ed.asOf.value }}</p></div>
                    <div class="space-y-2">
                      <div class="flex items-center justify-between">
                        <Label for="target-on">목표 잔액</Label>
                        <Switch id="target-on" :model-value="ed.targetOn.value" aria-label="목표 잔액 켜기" @update:model-value="ed.toggleTarget" />
                      </div>
                      <Input v-if="ed.targetOn.value" id="target" v-model.number="ed.plan.value.allowance_target" type="number" inputmode="numeric" min="1" placeholder="원" aria-label="목표 잔액 (원)" />
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <!-- ② 필요 예상 예산 -->
          <template v-if="data">
            <Card class="shadow-xs">
              <CardContent class="space-y-1 p-4">
                <div class="text-muted-foreground text-xs">필요 예상 예산</div>
                <div class="tabular text-2xl font-semibold tracking-tight">{{ won(totals.needed) }}</div>
                <template v-if="showFixed">
                  <button type="button" class="block w-full touch-manipulation text-left" @click="jumpToFixed">
                    <span class="text-muted-foreground block pt-3 text-xs">고정비용<span v-if="fixed.items.length">({{ fixedLabelNames(fixed.items) }})</span></span>
                    <span class="tabular block text-2xl font-semibold tracking-tight">{{ won(fixed.total) }}</span>
                  </button>
                  <div class="py-3"><div class="border-t" /></div>
                  <div class="tabular text-2xl font-semibold tracking-tight">총 {{ won(totals.needed + fixed.total) }}</div>
                </template>
              </CardContent>
            </Card>

            <!-- ③ 카테고리 예산 -->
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
            <!-- ④ 고정비용 -->
            <Card id="fixed-costs" class="scroll-mt-20 shadow-xs">
              <CardHeader class="flex flex-row items-center justify-between gap-2">
                <div class="min-w-0">
                  <CardTitle class="text-sm">고정비용</CardTitle>
                  <div class="tabular text-muted-foreground text-xs">{{ fixed.period.label }} · {{ won(fixed.total) }}</div>
                </div>
                <Button variant="outline" size="sm" class="gap-1" @click="addFixed"><Plus class="size-4" />추가</Button>
              </CardHeader>
              <CardContent class="space-y-4">
                <div v-if="fixedSplit.now.length" class="divide-y">
                  <PlanItemRow v-for="i in fixedSplit.now" :key="i.title + i.date" :item="i" variant="fixed" :cards="cardItems" :start-open="fresh.has(i)" @remove="ed.remove(i)" />
                </div>
                <div v-for="g in groups.cards" :key="g.card.title + g.card.date" class="rounded-lg border p-2">
                  <PlanItemRow :item="g.card" variant="card" :start-open="fresh.has(g.card)" @remove="ed.remove(g.card)" @rename="(t) => ed.rename(g.card, t)" />
                  <div class="tabular text-muted-foreground px-1 pb-1 text-xs">
                    포함 {{ won(cardBreakdown(g.card, g.children).childrenTotal) }} · 나머지 {{ won(cardBreakdown(g.card, g.children).rest) }}<span v-if="cardBreakdown(g.card, g.children).over" class="text-destructive"> · 포함 항목이 더 커요</span>
                  </div>
                  <div class="divide-y">
                    <PlanItemRow v-for="c in g.children" :key="c.title + c.date" :item="c" variant="fixed" :cards="cardItems" nested :start-open="fresh.has(c)" @remove="ed.remove(c)" />
                  </div>
                  <Button variant="ghost" size="sm" class="mt-1 gap-1" @click="addChild(g.card)"><Plus class="size-4" />포함 항목 추가</Button>
                </div>
                <div v-if="groups.orphans.length" class="divide-y rounded-lg border p-2">
                  <PlanItemRow v-for="i in groups.orphans" :key="i.title + i.date" :item="i" variant="fixed" :cards="cardItems" @remove="ed.remove(i)" />
                </div>
                <details v-if="fixedSplit.past.length" class="text-sm">
                  <summary class="text-muted-foreground cursor-pointer text-xs">지난 항목 {{ fixedSplit.past.length }}개</summary>
                  <div class="divide-y pt-2"><PlanItemRow v-for="i in fixedSplit.past" :key="i.title + i.date" :item="i" variant="fixed" :cards="cardItems" @remove="ed.remove(i)" /></div>
                </details>
                <Button variant="outline" size="sm" class="gap-1" @click="addCard"><Plus class="size-4" />카드대금 추가</Button>
              </CardContent>
            </Card>

            <!-- ⑤ 수입 -->
            <Card class="shadow-xs">
              <CardHeader class="flex flex-row items-center justify-between gap-2">
                <CardTitle class="text-sm">수입</CardTitle>
                <Button variant="outline" size="sm" class="gap-1" @click="addIncome"><Plus class="size-4" />추가</Button>
              </CardHeader>
              <CardContent>
                <div class="divide-y">
                  <PlanItemRow v-for="i in incomeSplit.now" :key="i.title + i.date" :item="i" variant="income" :start-open="fresh.has(i)" @remove="ed.remove(i)" />
                </div>
                <details v-if="incomeSplit.past.length" class="pt-2 text-sm">
                  <summary class="text-muted-foreground cursor-pointer text-xs">지난 항목 {{ incomeSplit.past.length }}개</summary>
                  <div class="divide-y pt-2"><PlanItemRow v-for="i in incomeSplit.past" :key="i.title + i.date" :item="i" variant="income" @remove="ed.remove(i)" /></div>
                </details>
              </CardContent>
            </Card>

            <!-- 원리금 출납은 하위 화면 -->
            <button type="button" class="w-full text-left" @click="router.push({ name: 'budget-loans' })">
              <Card class="hover:bg-muted/40 shadow-xs transition-colors">
                <CardContent class="flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <div class="text-sm font-semibold">원리금 출납</div>
                    <div class="tabular text-muted-foreground text-xs">{{ groups.loan.length }}건 · 매월 {{ won(loanTotal) }}</div>
                  </div>
                  <ChevronRight class="text-muted-foreground size-4 shrink-0" />
                </CardContent>
              </Card>
            </button>
          </template>

          <div v-if="canWrite || canPlan" class="bg-muted space-y-3 rounded-lg p-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <button v-if="canPlan" type="button" class="touch-manipulation text-left" :aria-expanded="breakdownOpen" @click="breakdownOpen = !breakdownOpen">
                <span class="text-muted-foreground flex items-center gap-1 text-sm">기간 끝 예상 잔액<ChevronDown :class="cn('size-4 transition-transform', breakdownOpen && 'rotate-180')" /></span>
                <span class="tabular block text-lg font-semibold">{{ projected === null ? "—" : won(projected) }}</span>
                <span v-if="projectedGap" :class="['block text-xs', projectedGap.reached ? 'text-success' : 'text-destructive']">{{ projectedGap.reached ? `목표보다 ${won(projectedGap.diff)} 많아요` : `목표까지 ${won(-projectedGap.diff)} 부족해요` }}</span>
              </button>
              <div class="ml-auto flex items-center gap-3">
                <span v-if="canPlan && ed.problem.value" class="text-destructive max-w-60 text-xs">{{ ed.problem.value }}</span>
                <Button :disabled="saving || (canPlan && !!ed.problem.value) || !hasChanges" @click="save">{{ saving ? "저장 중…" : "저장" }}</Button>
              </div>
            </div>
            <div v-if="canPlan" class="tl-fold" :data-open="breakdownOpen">
              <div class="tl-fold__inner">
                <ul v-if="parts" class="tabular divide-y border-t text-sm">
                  <li class="flex justify-between py-2"><span class="text-muted-foreground">지금 남은 돈</span><span>{{ won(parts.kept) }}</span></li>
                  <li class="flex justify-between py-2"><span class="text-muted-foreground">예정 수입</span><span>+{{ won(parts.income) }}</span></li>
                  <li class="flex justify-between py-2"><span class="text-muted-foreground">예정 지출(카드대금·직접 출금)</span><span>−{{ won(parts.outflow) }}</span></li>
                  <li class="flex justify-between py-2"><span class="text-muted-foreground">남은 예산(예비비 포함)</span><span>−{{ won(remainingBudget) }}</span></li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </CrossfadeSwap>
    </main>
  </div>
</template>
