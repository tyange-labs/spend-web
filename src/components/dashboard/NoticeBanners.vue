<script setup lang="ts">
import { ChevronRight, PiggyBank } from "@lucide/vue";
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { getNotices } from "@/api/spend";
import type { Notices } from "@/api/types";

// 메인 맨 위 알림: 매월 1일이면 예산 정하기. 평가 보고서는 헤더 분석 아이콘의 점으로 알린다.
const router = useRouter();
const notices = ref<Notices | null>(null);
onMounted(async () => {
  try { notices.value = await getNotices(); } catch { /* 알림은 없어도 메인은 그대로 */ }
});
</script>

<template>
  <button v-if="notices && notices.budget" type="button" class="hover:bg-muted/40 flex w-full items-center justify-between gap-3 border-t py-3 text-left transition-colors" @click="router.push({ name: 'budgets' })">
    <div class="flex min-w-0 items-center gap-3"><PiggyBank class="size-5 shrink-0" /><div class="min-w-0 text-sm font-semibold">이번 달 예산을 정해 볼까요?</div></div>
    <ChevronRight class="text-muted-foreground size-4 shrink-0" />
  </button>
</template>
