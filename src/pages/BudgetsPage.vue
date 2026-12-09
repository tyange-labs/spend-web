<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { toast } from "vue-sonner";
import { getRecommendation, putLimits } from "@/api/spend";
import type { Recommendations } from "@/api/types";
import AppHeader from "@/components/AppHeader.vue";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { budgetChanges, budgetTotals, fillSuggested } from "@/lib/budget";
import { won } from "@/lib/format";
import { usePermissions } from "@/stores/permissions";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";
import SkeletonRows from "@/ux/vue/SkeletonRows.vue";

const perms = usePermissions();
const data = ref<Recommendations | null>(null);
const inputs = ref<Record<string, string>>({});
const loading = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);

// 평균이 0이고 한도도 없는 카테고리는 보여 줄 것이 없다.
const items = computed(() => (data.value?.items ?? []).filter((i) => i.average_monthly > 0 || i.current_limit !== null));
const canWrite = computed(() => perms.can("budgets:write"));
const totals = computed(() => budgetTotals(items.value, inputs.value));
const dirty = computed(() => budgetChanges(items.value, inputs.value).changes.length > 0);

async function load() {
  loading.value = true;
  error.value = null;
  try {
    data.value = await getRecommendation();
    inputs.value = Object.fromEntries(data.value.items.map((i) => [i.category, i.current_limit === null ? "" : String(i.current_limit)]));
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const fill = () => { inputs.value = fillSuggested(items.value, inputs.value); };
async function save() {
  const { changes, invalid } = budgetChanges(items.value, inputs.value);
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
const range = computed(() => (data.value ? `${data.value.window_start.slice(5).replace("-", "/")} ~ ${data.value.window_end.slice(5).replace("-", "/")}` : ""));
</script>

<template>
  <div class="min-h-screen">
    <AppHeader title="예산" back="analysis" />
    <main class="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <p class="text-muted-foreground text-sm">카테고리별 월 예산은 고정 금액이에요. 최근 소비 평균에 10% 여유를 더해 5천 원 단위로 추천해요.</p>
      <CrossfadeSwap :loading="loading">
        <template #skeleton><SkeletonRows :count="5" row-height="3.5rem" /></template>
        <p v-if="error" class="text-destructive text-sm">불러오지 못했어요: {{ error }}</p>
        <div v-else-if="data" class="space-y-4">
          <Card class="shadow-xs">
            <CardContent class="space-y-1 p-4">
              <div class="text-muted-foreground text-xs">필요 예상 예산 (월, 카테고리 예산안의 합)</div>
              <div class="tabular text-2xl font-semibold tracking-tight">{{ won(totals.needed) }}</div>
              <div class="text-muted-foreground tabular text-xs">추천 합계 {{ won(totals.suggested) }} · 저장된 한도 합계 {{ won(totals.saved) }}</div>
            </CardContent>
          </Card>
          <p class="text-muted-foreground tabular text-xs">기준 {{ range }} · 데이터가 덮는 날 {{ data.covered_days }}일 (90일에 가까울수록 믿을 만해요)</p>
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
              <p v-if="!items.length" class="text-muted-foreground p-6 text-center text-sm">아직 추천할 소비 데이터가 없어요.</p>
            </CardContent>
          </Card>
          <p class="text-muted-foreground text-xs">칸을 비우고 저장하면 그 카테고리의 한도를 없애요. 평균과 추천은 지금 한도와 비교하는 참고 값이에요.</p>
        </div>
      </CrossfadeSwap>
    </main>
  </div>
</template>
