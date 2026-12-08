<script setup lang="ts">
import { Card } from "@/components/ui/card";
</script>

<template>
  <!-- 결제 내역 화면과 같은 배치: 검색창, 카테고리 칩, 합계 줄, 날짜 카드 두 장. -->
  <div class="space-y-4" role="status" aria-label="불러오는 중">
    <i class="tl-skeleton h-9 w-full" />
    <div class="flex gap-2"><i v-for="n in 4" :key="n" class="tl-skeleton tl-skeleton--pill h-7 w-16" /></div>
    <i class="tl-skeleton h-4 w-40" />
    <Card v-for="g in 2" :key="g" class="gap-0 py-0 shadow-xs">
      <div class="bg-muted/40 flex items-center justify-between rounded-t-xl px-5 py-3"><i class="tl-skeleton h-4 w-20" /><i class="tl-skeleton h-3 w-16" /></div>
      <div class="divide-y px-5">
        <div v-for="r in g === 1 ? 2 : 3" :key="r" class="flex items-start gap-3 py-3">
          <i class="tl-skeleton h-3 w-10" />
          <div class="flex-1 space-y-2"><i class="tl-skeleton h-4 w-3/5" /><i class="tl-skeleton tl-skeleton--pill h-5 w-14" /></div>
          <i class="tl-skeleton h-4 w-16" />
        </div>
      </div>
    </Card>
  </div>
</template>
