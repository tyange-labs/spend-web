<script setup lang="ts">
import { ChevronRight, PiggyBank } from "@lucide/vue";
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { getNotices } from "@/api/spend";
import type { Notices } from "@/api/types";
import { Card, CardContent } from "@/components/ui/card";

// 메인 맨 위 알림: 매월 1일이면 예산 정하기. 평가 보고서는 헤더 분석 아이콘의 점으로 알린다.
const router = useRouter();
const notices = ref<Notices | null>(null);
onMounted(async () => {
  try { notices.value = await getNotices(); } catch { /* 알림은 없어도 메인은 그대로 */ }
});
</script>

<template>
  <div v-if="notices && notices.budget" class="space-y-2">
    <button v-if="notices.budget" type="button" class="w-full text-left" @click="router.push({ name: 'budgets' })">
      <Card class="hover:bg-muted/40 shadow-xs transition-colors"><CardContent class="flex items-center justify-between gap-3 py-3">
        <div class="flex min-w-0 items-center gap-3"><PiggyBank class="size-5 shrink-0" /><div class="min-w-0"><div class="text-sm font-semibold">이번 달 예산을 정해 볼까요?</div></div></div>
        <ChevronRight class="text-muted-foreground size-4 shrink-0" />
      </CardContent></Card>
    </button>
  </div>
</template>
