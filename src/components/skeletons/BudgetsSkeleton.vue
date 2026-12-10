<script setup lang="ts">
import { Card, CardContent, CardHeader } from "@/components/ui/card";

// 고정비용 블록은 그 권한이 있을 때만 실제 화면에 있다.
withDefaults(defineProps<{ withFixed?: boolean; withPlan?: boolean; rows?: number }>(), { withFixed: true, withPlan: true, rows: 6 });
</script>

<template>
  <!-- 실제 예산 화면과 같은 배치: 합계 카드(필요 예상 예산·고정비용·총액), 추천 버튼, 카테고리 줄(이름·월평균·추천·입력칸), 기본 금액·일정 카드. 겉모양은 그대로 두고 안쪽만 뼈대로. -->
  <div class="space-y-4" role="status" aria-label="불러오는 중">
    <Card v-if="withPlan" class="shadow-xs">
      <CardContent class="space-y-2 p-4"><i class="tl-skeleton h-8 w-40" /><i class="tl-skeleton h-3 w-56 max-w-full" /></CardContent>
    </Card>
    <Card class="shadow-xs">
      <CardContent class="space-y-1 p-4">
        <i class="tl-skeleton h-4 w-24" />
        <i class="tl-skeleton h-8 w-40" />
        <template v-if="withFixed">
          <div class="pt-3"><i class="tl-skeleton block h-4 w-48 max-w-full" /></div>
          <i class="tl-skeleton h-8 w-36" />
          <div class="py-3"><div class="border-t" /></div>
          <i class="tl-skeleton h-8 w-44" />
        </template>
      </CardContent>
    </Card>

    <div class="flex gap-2"><i class="tl-skeleton h-8 w-36 rounded-md" /></div>

    <Card class="shadow-xs">
      <CardContent class="divide-y p-0">
        <div v-for="n in rows" :key="n" class="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 p-4 sm:grid-cols-[1fr_7rem_7rem_8rem]">
          <i class="tl-skeleton h-5 w-16" />
          <i class="tl-skeleton h-4 w-24 justify-self-end sm:order-2" />
          <i class="tl-skeleton h-4 w-20 sm:order-3 sm:justify-self-end" />
          <i class="tl-skeleton col-span-2 h-9 w-full rounded-md sm:order-4 sm:col-span-1" />
        </div>
      </CardContent>
    </Card>

    <template v-if="withPlan">
      <Card class="shadow-xs">
        <CardHeader><i class="tl-skeleton h-4 w-20" /></CardHeader>
        <CardContent class="space-y-3"><div v-for="n in 3" :key="n" class="flex items-center justify-between"><i class="tl-skeleton h-4 w-32" /><i class="tl-skeleton h-4 w-20" /></div></CardContent>
      </Card>
      <Card class="shadow-xs">
        <CardHeader><i class="tl-skeleton h-4 w-12" /></CardHeader>
        <CardContent class="space-y-3"><div class="flex items-center justify-between"><i class="tl-skeleton h-4 w-24" /><i class="tl-skeleton h-4 w-24" /></div></CardContent>
      </Card>
      <Card class="shadow-xs"><CardContent class="flex items-center justify-between"><i class="tl-skeleton h-4 w-24" /><i class="tl-skeleton h-4 w-4" /></CardContent></Card>
    </template>
  </div>
</template>
