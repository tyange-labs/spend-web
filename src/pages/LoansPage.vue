<script setup lang="ts">
import { ChevronRight, Plus } from "@lucide/vue";
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { toast } from "vue-sonner";
import type { PlanItem } from "@/api/types";
import AppHeader from "@/components/AppHeader.vue";
import PlanItemRow from "@/components/budget/PlanItemRow.vue";
import SkeletonRows from "@/ux/vue/SkeletonRows.vue";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { won } from "@/lib/format";
import { groupPlan } from "@/lib/planGroups";
import { usePermissions } from "@/stores/permissions";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";
import { useBooted } from "@/ux/vue/useBooted";
import { usePlanEditor } from "@/usePlanEditor";

// 원리금 출납 항목(대출 상환일·금액·입금 계좌·미리 알림)을 추가·수정·삭제한다. 예산(고정비용)과는 별개라서 예산 화면의 하위 화면으로 둔다.
// 매달 확인하는 일은 출납 체크리스트 화면이 맡는다.
const router = useRouter();
const perms = usePermissions();
const ed = usePlanEditor();
const loading = ref(true);
const error = ref<string | null>(null);
const saving = ref(false);
const booted = useBooted(() => !loading.value || !!error.value);
const loans = computed(() => groupPlan(ed.plan.value.items).loan);
const total = computed(() => loans.value.reduce((s, i) => s + Math.abs(i.amount), 0));
const fresh = new WeakSet<PlanItem>();

async function load() {
  loading.value = true;
  error.value = null;
  try { await ed.load(); } catch (e) { error.value = e instanceof Error ? e.message : String(e); } finally { loading.value = false; }
}
onMounted(load);

function add() {
  // 원리금은 알림 전용(`info`)이라 잔액 계산에는 영향이 없고, 출납 체크리스트에 올린다.
  fresh.add(ed.add({ kind: "info", layer: "loan", repeat: "monthly", checklist: true, bizday: "next", remind_days: [3, 1] }));
}
async function save() {
  const err = ed.check();
  if (err) return void toast.error(err);
  saving.value = true;
  try { await ed.save(); toast.success("저장했어요"); } catch (e) { toast.error(e instanceof Error ? e.message : "저장하지 못했어요"); } finally { saving.value = false; }
}
</script>

<template>
  <div class="min-h-screen">
    <AppHeader title="원리금 출납" back="budgets" />
    <main class="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <CrossfadeSwap :loading="!booted">
        <template #skeleton><SkeletonRows :count="5" row-height="3.5rem" /></template>
        <p v-if="error" class="text-destructive text-sm">불러오지 못했어요: {{ error }}</p>
        <div v-else class="space-y-4">
          <Card class="shadow-xs">
            <CardHeader class="flex flex-row items-center justify-between gap-2">
              <div class="min-w-0">
                <CardTitle class="text-sm">원리금</CardTitle>
                <div class="tabular text-muted-foreground text-xs">{{ loans.length }}건 · 매월 {{ won(total) }}</div>
              </div>
              <Button variant="outline" size="sm" class="gap-1" @click="add"><Plus class="size-4" />추가</Button>
            </CardHeader>
            <CardContent>
              <div class="divide-y">
                <PlanItemRow v-for="i in loans" :key="i.title + i.date" :item="i" variant="loan" :start-open="fresh.has(i)" @remove="ed.remove(i)" />
              </div>
            </CardContent>
          </Card>

          <button v-if="perms.can('checklist:read')" type="button" class="w-full text-left" @click="router.push({ name: 'checklist' })">
            <Card class="hover:bg-muted/40 shadow-xs transition-colors">
              <CardContent class="flex items-center justify-between gap-3">
                <div class="text-sm font-semibold">출납 체크리스트</div>
                <ChevronRight class="text-muted-foreground size-4 shrink-0" />
              </CardContent>
            </Card>
          </button>

          <div class="bg-muted flex flex-wrap items-center justify-end gap-3 rounded-lg p-4">
            <span v-if="ed.problem.value" class="text-destructive max-w-60 text-xs">{{ ed.problem.value }}</span>
            <Button :disabled="saving || !!ed.problem.value || !ed.dirty.value" @click="save">{{ saving ? "저장 중…" : "저장" }}</Button>
          </div>
        </div>
      </CrossfadeSwap>
    </main>
  </div>
</template>
