<script setup lang="ts">
import { ArrowLeft, Plus, Trash2 } from "@lucide/vue";
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { toast } from "vue-sonner";
import { getPlan, putPlan } from "@/api/spend";
import type { Plan } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { balanceSeries } from "@/lib/aggregate";
import { customPeriod, defaultRange, kstDate } from "@/lib/cycle";
import { won } from "@/lib/format";
import { emptyPlan, KINDS, newItem, normalizePlan, validatePlan } from "@/lib/plan";

const router = useRouter();
const plan = ref<Plan>(emptyPlan());
const periodStart = computed({ get: () => plan.value.period_start ?? "", set: (v) => { plan.value.period_start = v; } });
const periodEnd = computed({ get: () => plan.value.period_end ?? "", set: (v) => { plan.value.period_end = v; } });
const loading = ref(true);
const saving = ref(false);

const todayYmd = () => { const t = kstDate(new Date()); return `${t.y}-${String(t.m).padStart(2, "0")}-${String(t.d).padStart(2, "0")}`; };
// 금액 칸은 "지출"이어도 양수로 입력하고, 저장할 때 부호를 맞춘다(normalizePlan).
const shown = (n: number) => Math.abs(n);

onMounted(async () => {
  try {
    const saved = await getPlan();
    plan.value = saved ? { ...saved, items: saved.items.map((i) => ({ ...i, repeat: i.repeat ?? null, amount: shown(i.amount) })), next_kept_note: saved.next_kept_note ?? "" } : emptyPlan();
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

const problem = computed(() => validatePlan(plan.value));
// 이 화면의 천장 미리보기: 남기는 금액 + 보유금 − 지출 일정 합
// 미리보기: 결제 기록 없이 일정만 반영한 기간 끝 예상 잔액(기간·값이 올바를 때만)
const preview = computed(() => {
  if (problem.value) return null;
  const n = normalizePlan(plan.value);
  const s = balanceSeries(n, [], customPeriod(n.period_start!, n.period_end!), todayYmd());
  return s.length ? s[s.length - 1]!.balance : null;
});

const add = () => plan.value.items.push(newItem(todayYmd()));
const remove = (i: number) => plan.value.items.splice(i, 1);

async function save() {
  const err = validatePlan(plan.value);
  if (err) return void toast.error(err);
  saving.value = true;
  try {
    const saved = await putPlan(normalizePlan(plan.value));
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
      <div class="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3 sm:px-6">
        <Button variant="ghost" size="icon" aria-label="돌아가기" @click="router.push({ name: 'dashboard' })"><ArrowLeft class="size-4" /></Button>
        <h1 class="text-sm font-semibold">돈 계획</h1>
      </div>
    </header>

    <main class="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <Skeleton v-if="loading" class="h-72 rounded-xl" />
      <template v-else>
        <Card class="shadow-xs">
          <CardHeader>
            <CardTitle class="text-sm">기본 금액</CardTitle>
            <CardDescription>보는 기간과 그 시작 때 가진 돈만 정하면 돼요. 남은 돈은 그 금액에서 기간 안의 결제와 예정 지출을 빼서 자동으로 계산해요. 값은 서버에만 저장돼요.</CardDescription>
          </CardHeader>
          <CardContent class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-2"><Label for="ps">보는 기간 시작일</Label><Input id="ps" v-model="periodStart" type="date" required /></div>
            <div class="space-y-2"><Label for="pe">보는 기간 끝일</Label><Input id="pe" v-model="periodEnd" type="date" required /></div>
            <div class="space-y-2"><Label for="kept">기간 시작 때 가진 돈 (원)</Label><Input id="kept" v-model.number="plan.kept" type="number" inputmode="numeric" min="0" /></div>
          </CardContent>
        </Card>

        <Card class="shadow-xs">
          <CardHeader>
            <CardTitle class="text-sm">일정</CardTitle>
            <CardDescription>"지출"은 빼고 "입금"은 더해서 예상 잔액을 그려요. "매월"은 첫 날짜의 일(日)에 매달 생기고, 짧은 달은 말일이에요. 금액은 양수로 넣으면 저장할 때 부호를 맞춰요.</CardDescription>
          </CardHeader>
          <CardContent class="space-y-3">
            <p v-if="plan.items.length === 0" class="text-muted-foreground text-sm">일정이 없어요.</p>
            <div v-for="(item, i) in plan.items" :key="i" class="grid grid-cols-[1fr_auto] gap-2 rounded-lg border p-3 sm:grid-cols-[8.5rem_1fr_7rem_5.5rem_5.5rem_auto] sm:items-center">
              <Input v-model="item.date" type="date" aria-label="날짜" class="col-span-2 sm:col-span-1" />
              <Input v-model="item.title" placeholder="이름 (예: 카드 결제)" aria-label="이름" class="col-span-2 sm:col-span-1" />
              <Input v-model.number="item.amount" type="number" inputmode="numeric" min="0" placeholder="금액" aria-label="금액" />
              <select v-model="item.kind" aria-label="종류" class="border-input bg-background h-9 rounded-md border px-2 text-sm">
                <option v-for="k in KINDS" :key="k.value" :value="k.value">{{ k.label }}</option>
              </select>
              <select v-model="item.repeat" aria-label="반복" class="border-input bg-background h-9 rounded-md border px-2 text-sm">
                <option :value="null">한 번</option>
                <option value="monthly">매월</option>
              </select>
              <Button variant="ghost" size="icon" aria-label="일정 삭제" @click="remove(i)"><Trash2 class="size-4" /></Button>
            </div>
            <Button variant="outline" size="sm" @click="add"><Plus class="mr-1 size-4" />일정 추가</Button>
          </CardContent>
        </Card>

        <Card class="shadow-xs">
          <CardHeader><CardTitle class="text-sm">메모</CardTitle><CardDescription>대시보드 일정 카드 아래에 보여요. (200자)</CardDescription></CardHeader>
          <CardContent><Input v-model="plan.next_kept_note" placeholder="예: 다음 달 월급 들어오면 …" aria-label="메모" /></CardContent>
        </Card>

        <div class="bg-muted flex flex-wrap items-center justify-between gap-3 rounded-lg p-4">
          <div class="text-sm"><span class="text-muted-foreground">기간 끝 예상 잔액 (미리보기)</span><div class="tabular text-lg font-semibold">{{ preview === null ? "—" : won(preview) }}</div></div>
          <div class="flex items-center gap-3">
            <span v-if="problem" class="text-destructive max-w-60 text-xs">{{ problem }}</span>
            <Button :disabled="saving || !!problem" @click="save">{{ saving ? "저장 중…" : "저장" }}</Button>
          </div>
        </div>
      </template>
    </main>
  </div>
</template>
