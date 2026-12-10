<script setup lang="ts">
// 고정비용 블록은 그 권한이 있을 때만 실제 화면에 있다.
withDefaults(defineProps<{ withFixed?: boolean; withPlan?: boolean; rows?: number }>(), { withFixed: true, withPlan: true, rows: 6 });
</script>

<template>
  <!-- 실제 예산 화면과 같은 배치(카드 없이 구분선): 주기, 필요 예상 예산, 추천·저장 줄, 카테고리 줄(이름·월평균·추천·입력칸), 하위 화면 두 줄, 예상 잔액. 안쪽만 뼈대로. -->
  <div class="space-y-4" role="status" aria-label="불러오는 중">
    <div v-if="withPlan" class="space-y-2 py-2"><i class="tl-skeleton h-8 w-40" /><i class="tl-skeleton h-3 w-56 max-w-full" /></div>
    <div class="space-y-1 border-t pt-4"><i class="tl-skeleton h-4 w-24" /><i class="tl-skeleton h-8 w-40" /></div>
    <div class="flex items-center justify-between"><i class="tl-skeleton h-8 w-36 rounded-md" /><i class="tl-skeleton h-8 w-14 rounded-md" /></div>
    <div class="divide-y">
      <div v-for="n in rows" :key="n" class="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-3 sm:grid-cols-[1fr_7rem_7rem_15rem]">
        <i class="tl-skeleton h-5 w-16" />
        <i class="tl-skeleton h-4 w-24 justify-self-end sm:order-2" />
        <i class="tl-skeleton h-4 w-20 sm:order-3 sm:justify-self-end" />
        <i class="tl-skeleton col-span-2 h-9 w-full rounded-md sm:order-4 sm:col-span-1" />
      </div>
    </div>
    <template v-if="withPlan">
      <div class="space-y-1 border-t py-3"><i class="tl-skeleton h-4 w-24" /><i class="tl-skeleton block h-3 w-32" /></div>
      <div class="space-y-1 border-t py-3"><i class="tl-skeleton h-4 w-24" /><i class="tl-skeleton block h-3 w-32" /></div>
      <div class="space-y-1 border-t pt-4"><i class="tl-skeleton h-4 w-28" /><i class="tl-skeleton h-6 w-32" /></div>
    </template>
  </div>
</template>
