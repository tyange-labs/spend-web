<script setup lang="ts">
import { Plus } from "@lucide/vue";
import { computed, onMounted, ref } from "vue";
import { toast } from "vue-sonner";
import type { PlanItem } from "@/api/types";
import AppHeader from "@/components/AppHeader.vue";
import PlanItemRow from "@/components/budget/PlanItemRow.vue";
import SkeletonRows from "@/ux/vue/SkeletonRows.vue";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { periodFixedCosts } from "@/lib/fixedCosts";
import { won } from "@/lib/format";
import { cardBreakdown, groupPlan } from "@/lib/planGroups";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";
import { useBooted } from "@/ux/vue/useBooted";
import { usePlanEditor } from "@/usePlanEditor";

// 고정비용(추가·수정·삭제). 카드대금에 포함된 항목(할부·구독 등)은 카드대금 아래에 묶는다 — 카드대금 = 포함 항목 합 + 나머지라서 겹쳐 계산되지 않는다.
// 예산(`/budgets`)의 하위 화면이다.
const ed = usePlanEditor();
const loading = ref(true);
const error = ref<string | null>(null);
const saving = ref(false);
const booted = useBooted(() => !loading.value || !!error.value);
const groups = computed(() => groupPlan(ed.plan.value.items));
const cardItems = computed(() => groups.value.cards.map((c) => c.card));
const fixed = computed(() => {
  try { return periodFixedCosts(ed.plan.value, new Date()); } catch { return periodFixedCosts(null, new Date()); }
});
// 이미 지나간 한 번짜리 항목은 접어 둔다.
const isPast = (i: PlanItem) => i.repeat !== "monthly" && !!ed.plan.value.period_start && i.date < ed.plan.value.period_start;
const fixedSplit = computed(() => ({ now: groups.value.fixed.filter((i) => !isPast(i)), past: groups.value.fixed.filter(isPast) }));
const fresh = new WeakSet<PlanItem>();
const mark = (item: PlanItem) => { fresh.add(item); return item; };
const addFixed = () => mark(ed.add({ kind: "expense", layer: "fixed", repeat: "monthly" }));
const addChild = (card: PlanItem) => mark(ed.add({ kind: "info", layer: "fixed", repeat: "monthly", parent: card.title, date: card.date }));
const addCard = () => mark(ed.add({ kind: "expense", layer: "card", repeat: "monthly", title: "" }));

async function load() {
  loading.value = true;
  error.value = null;
  try { await ed.load(); } catch (e) { error.value = e instanceof Error ? e.message : String(e); } finally { loading.value = false; }
}
onMounted(load);
async function save() {
  const err = ed.check();
  if (err) return void toast.error(err);
  saving.value = true;
  try { await ed.save(); toast.success("저장했어요"); } catch (e) { toast.error(e instanceof Error ? e.message : "저장하지 못했어요"); } finally { saving.value = false; }
}
</script>

<template>
  <div class="min-h-screen">
    <AppHeader title="고정비용" back="budgets" />
    <main class="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <CrossfadeSwap :loading="!booted">
        <template #skeleton><SkeletonRows :count="6" row-height="3.5rem" /></template>
        <p v-if="error" class="text-destructive text-sm">불러오지 못했어요: {{ error }}</p>
        <div v-else class="space-y-4">
      <Card class="shadow-xs">
        <CardHeader class="flex flex-row items-center justify-between gap-2">
          <div class="min-w-0">
            <CardTitle class="text-sm">고정비용</CardTitle>
            <div class="tabular text-muted-foreground text-xs">{{ fixed.period.label }} · {{ won(fixed.total) }}</div>
          </div>
          <DropdownMenu>
                <DropdownMenuTrigger as-child><Button variant="outline" size="sm" class="gap-1"><Plus class="size-4" />추가</Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem @select="addFixed">고정비용</DropdownMenuItem>
                  <DropdownMenuItem @select="addCard">카드대금</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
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
        </CardContent>
      </Card>


          <div class="bg-muted flex flex-wrap items-center justify-end gap-3 rounded-lg p-4">
            <span v-if="ed.problem.value" class="text-destructive max-w-60 text-xs">{{ ed.problem.value }}</span>
            <Button :disabled="saving || !!ed.problem.value || !ed.dirty.value" @click="save">{{ saving ? "저장 중…" : "저장" }}</Button>
          </div>
        </div>
      </CrossfadeSwap>
    </main>
  </div>
</template>
