<script setup lang="ts">
import { ArrowLeft, ChevronRight } from "@lucide/vue";
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { getAudit } from "@/api/spend";
import type { AuditEntry } from "@/api/types";
import AuditList from "@/components/dashboard/AuditList.vue";
import { Button } from "@/components/ui/button";
import HeaderTools from "@/components/HeaderTools.vue";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useSections } from "@/stores/sections";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";
import SkeletonRows from "@/ux/vue/SkeletonRows.vue";

const router = useRouter();
const sec = useSections();
const rows = ref<AuditEntry[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);

onMounted(async () => {
  if (!sec.visible("history")) { loading.value = false; return; }
  try {
    rows.value = await getAudit(100);
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="min-h-screen">
    <header class="bg-background/80 sticky top-0 z-10 border-b backdrop-blur">
      <div class="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div class="flex items-center gap-2">
        <Button v-if="sec.canOpen('dashboard')" variant="ghost" size="icon" aria-label="돌아가기" @click="router.push({ name: 'dashboard' })"><ArrowLeft class="size-4" /></Button>
        <h1 class="text-sm font-semibold">설정</h1>
        </div>
        <HeaderTools />
      </div>
    </header>

    <main class="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
      <button v-if="sec.canEditPlan" type="button" class="w-full text-left" @click="router.push({ name: 'plan' })">
        <Card class="hover:bg-muted/40 shadow-xs transition-colors">
          <CardContent class="flex items-center justify-between gap-3">
            <div>
              <div class="text-sm font-semibold">돈 계획</div>
              <div class="text-muted-foreground text-xs">기간, 지금 남은 돈, 목표 잔액, 수입/지출을 정해요.</div>
            </div>
            <ChevronRight class="text-muted-foreground size-4 shrink-0" />
          </CardContent>
        </Card>
      </button>

      <Card v-if="sec.visible('history')" class="shadow-xs">
        <CardHeader>
          <CardTitle class="text-sm">변경 기록</CardTitle>
          <CardDescription>누가 언제 무엇을 바꿨는지 최근 100건까지 보여요. 금액 같은 값은 기록에 남기지 않아요.</CardDescription>
        </CardHeader>
        <CardContent>
          <CrossfadeSwap :loading="loading">
            <template #skeleton><SkeletonRows :count="3" row-height="4.5rem" /></template>
            <p v-if="error" class="text-destructive text-sm">불러오지 못했어요: {{ error }}</p>
            <AuditList v-else :rows="rows" />
          </CrossfadeSwap>
        </CardContent>
      </Card>
    </main>
  </div>
</template>
