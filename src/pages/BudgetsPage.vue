<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { toast } from "vue-sonner";
import { getPlan, getRecommendation, putLimits } from "@/api/spend";
import type { Plan, Recommendations, RecommendationItem } from "@/api/types";
import AppHeader from "@/components/AppHeader.vue";
import BudgetsSkeleton from "@/components/skeletons/BudgetsSkeleton.vue";
import { ChevronDown } from "@lucide/vue";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { budgetChanges, budgetTotals, fillSuggested } from "@/lib/budget";
import { dayLabel } from "@/lib/calendar";
import { fixedLabelNames, nextCycleFixedCosts } from "@/lib/fixedCosts";
import { cn } from "@/lib/utils";
import { won } from "@/lib/format";
import { usePermissions } from "@/stores/permissions";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";
import { useBooted } from "@/ux/vue/useBooted";

const perms = usePermissions();
const data = ref<Recommendations | null>(null);
const plan = ref<Plan | null>(null);
const fixedOpen = ref(false);
/** 계획을 마지막으로 불러온 시각 */
const planLoadedAt = ref<Date | null>(null);
const inputs = ref<Record<string, string>>({});
const loading = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);
// 뼈대는 첫 로딩에만 쓴다(래치). 저장 뒤 다시 받을 때 뼈대로 돌아가면 화면이 접혔다 펴져서 어색하다(design-system loading.md §1).
const booted = useBooted(() => !loading.value || !!error.value);

// 평균이 0이고 한도도 없는 카테고리는 보여 줄 것이 없다.
const items = computed(() => (data.value?.items ?? []).filter((i) => i.average_monthly > 0 || i.current_limit !== null));
// 예비비는 카테고리 줄 맨 끝에 붙는 한 줄이다(저장·합계 계산은 다른 카테고리와 같다).
const reserveItem = computed<RecommendationItem>(() => ({ category: "예비비", average_monthly: 0, suggested: data.value?.reserve_suggested ?? 0, current_limit: data.value?.reserve_current ?? null }));
const rows = computed(() => [...items.value, reserveItem.value]);
const canWrite = computed(() => perms.can("budgets:write"));
const totals = computed(() => budgetTotals(rows.value, inputs.value));
// 고정비용은 입력칸이 아니라 계획(일정)에서 읽는 참고 합계라서 예산 저장에 영향이 없다.
const showFixed = computed(() => perms.can("calendar:fixed"));
const fixed = computed(() => nextCycleFixedCosts(plan.value, new Date()));
const loadedTime = computed(() => (planLoadedAt.value ? planLoadedAt.value.toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: "numeric", minute: "2-digit", hour12: false }) : ""));
const dirty = computed(() => budgetChanges(rows.value, inputs.value).changes.length > 0);

async function load() {
  loading.value = true;
  error.value = null;
  try {
    const rec = await getRecommendation();
    data.value = rec;
    plan.value = showFixed.value ? await getPlan().catch(() => null) : null;
    planLoadedAt.value = new Date();
    inputs.value = Object.fromEntries([...rec.items, { category: "예비비", current_limit: rec.reserve_current }].map((i) => [i.category, i.current_limit === null ? "" : String(i.current_limit)]));
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const fill = () => { inputs.value = fillSuggested(rows.value, inputs.value); };
async function save() {
  const { changes, invalid } = budgetChanges(rows.value, inputs.value);
  if (invalid) return toast.error(`${invalid} 금액을 확인해 주세요(1원 이상 숫자)`);
  if (!changes.length) return toast.message("바뀐 예산이 없어요");
  saving.value = true;
  try {
    await putLimits(changes);
    toast.success(`${changes.length}개 카테고리 예산을 저장했어요`);
    await load();
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "저장하지 못했어요");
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
        <template #skeleton><BudgetsSkeleton :with-fixed="showFixed" :rows="Math.max(rows.length, 6)" /></template>
        <p v-if="error" class="text-destructive text-sm">불러오지 못했어요: {{ error }}</p>
        <div v-else-if="data" class="space-y-4">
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
            <Button size="sm" :disabled="saving || !dirty" @click="save">{{ saving ? "저장 중…" : "저장" }}</Button>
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
        </div>
      </CrossfadeSwap>
    </main>
  </div>
</template>
