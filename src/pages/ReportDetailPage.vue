<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { getReport } from "@/api/spend";
import { useBadges } from "@/stores/badges";
import type { ReportDetail } from "@/api/types";
import AppHeader from "@/components/AppHeader.vue";
import { Card, CardContent } from "@/components/ui/card";
import { renderMarkdown } from "@/lib/markdown";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";
import SkeletonRows from "@/ux/vue/SkeletonRows.vue";

const route = useRoute();
const badges = useBadges();
const report = ref<ReportDetail | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);
const html = computed(() => (report.value ? renderMarkdown(report.value.body) : ""));
const range = computed(() => (report.value ? `${report.value.cycle_start.replace(/-/g, ".")} ~ ${report.value.cycle_end.replace(/-/g, ".")}` : ""));

onMounted(async () => {
  try {
    report.value = await getReport(Number(route.params.id));
    badges.markSeen(report.value.report_id);
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="min-h-screen">
    <AppHeader title="평가 보고서" back="reports" />
    <main class="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <CrossfadeSwap :loading="loading">
        <template #skeleton><SkeletonRows :count="4" row-height="3rem" /></template>
        <p v-if="error" class="text-destructive text-sm">불러오지 못했어요: {{ error }}</p>
        <Card v-else-if="report" class="shadow-xs">
          <CardContent class="space-y-4">
            <div>
              <h2 class="text-lg font-semibold tracking-tight">{{ report.title }}</h2>
              <p class="text-muted-foreground tabular text-xs">{{ range }} 평가</p>
            </div>
            <!-- eslint-disable-next-line vue/no-v-html -->
            <div class="report-body" v-html="html" />
          </CardContent>
        </Card>
      </CrossfadeSwap>
    </main>
  </div>
</template>

<style scoped>
.report-body :deep(h1), .report-body :deep(h2), .report-body :deep(h3) { font-weight: 600; margin: 1.25rem 0 0.5rem; }
.report-body :deep(h2) { font-size: 1rem; }
.report-body :deep(h3) { font-size: 0.9rem; }
.report-body :deep(p) { margin: 0.5rem 0; line-height: 1.7; font-size: 0.9rem; }
.report-body :deep(ul), .report-body :deep(ol) { margin: 0.5rem 0; padding-left: 1.25rem; font-size: 0.9rem; line-height: 1.7; }
.report-body :deep(ul) { list-style: disc; }
.report-body :deep(ol) { list-style: decimal; }
.report-body :deep(strong) { font-weight: 600; }
.report-body :deep(table) { width: 100%; font-size: 0.85rem; border-collapse: collapse; margin: 0.75rem 0; }
.report-body :deep(th), .report-body :deep(td) { border-bottom: 1px solid var(--border); padding: 0.35rem 0.5rem; text-align: left; }
.report-body :deep(code) { background: var(--muted); border-radius: 0.25rem; padding: 0 0.25rem; font-size: 0.85em; }
.report-body :deep(a) { text-decoration: underline; }
.report-body :deep(blockquote) { border-left: 3px solid var(--border); padding-left: 0.75rem; color: var(--muted-foreground); margin: 0.75rem 0; }
</style>
