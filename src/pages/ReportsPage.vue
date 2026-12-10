<script setup lang="ts">
import { ChevronRight, FileText } from "@lucide/vue";
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { getReports } from "@/api/spend";
import { useBadges } from "@/stores/badges";
import type { ReportSummary } from "@/api/types";
import AppHeader from "@/components/AppHeader.vue";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import SkeletonRows from "@/ux/vue/SkeletonRows.vue";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";

const router = useRouter();
const badges = useBadges();
const rows = ref<ReportSummary[]>([]);
const loading = ref(true);
const error = ref<string | null>(null);
const range = (r: ReportSummary) => `${r.cycle_start.slice(5).replace("-", "/")} ~ ${r.cycle_end.slice(5).replace("-", "/")}`;
const made = (r: ReportSummary) => r.created_at.slice(0, 10).replace(/-/g, ".");

onMounted(async () => {
  try {
    rows.value = await getReports();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="min-h-screen">
    <AppHeader title="평가 보고서" back="analysis" />
    <main class="mx-auto max-w-3xl space-y-3 px-4 py-6 sm:px-6">
      <p class="text-muted-foreground text-sm">매 주기 첫날, 직전 주기의 소비를 평가한 보고서가 쌓여요.</p>
      <CrossfadeSwap :loading="loading">
        <template #skeleton><SkeletonRows :count="3" row-height="4.5rem" /></template>
        <p v-if="error" class="text-destructive text-sm">불러오지 못했어요: {{ error }}</p>
        <p v-else-if="!rows.length" class="text-muted-foreground py-10 text-center text-sm">아직 보고서가 없어요. 주기 첫날에 만들어져요.</p>
        <ul v-else class="space-y-2">
          <li v-for="r in rows" :key="r.report_id">
            <button type="button" class="w-full text-left" @click="router.push({ name: 'report', params: { id: r.report_id } })">
              <Card class="hover:bg-muted/40 shadow-xs transition-colors">
                <CardContent class="flex items-center justify-between gap-3">
                  <div class="flex min-w-0 items-center gap-3">
                    <FileText class="text-muted-foreground size-5 shrink-0" />
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5"><span class="truncate text-sm font-semibold">{{ r.title }}</span><span v-if="badges.isUnseen(r.report_id)" class="bg-destructive size-2 shrink-0 rounded-full" aria-label="새 보고서" /></div>
                      <div class="text-muted-foreground tabular text-xs">{{ range(r) }} · {{ made(r) }} 작성</div>
                    </div>
                  </div>
                  <ChevronRight class="text-muted-foreground size-4 shrink-0" />
                </CardContent>
              </Card>
            </button>
          </li>
        </ul>
      </CrossfadeSwap>
      <Button v-if="error" variant="outline" size="sm" @click="router.go(0)">다시 시도</Button>
    </main>
  </div>
</template>
