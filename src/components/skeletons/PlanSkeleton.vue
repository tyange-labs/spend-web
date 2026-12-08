<script setup lang="ts">
import { Card, CardContent, CardHeader } from "@/components/ui/card";
</script>

<template>
  <!-- 돈 계획 화면과 같은 카드 두 장(기본 금액, 수입/지출). -->
  <div class="space-y-4" role="status" aria-label="불러오는 중">
    <Card class="shadow-xs">
      <CardHeader class="space-y-2"><i class="tl-skeleton h-4 w-20" /><i class="tl-skeleton h-3 w-full max-w-md" /></CardHeader>
      <CardContent class="grid gap-4 sm:grid-cols-2">
        <div v-for="n in 4" :key="n" class="space-y-2"><i class="tl-skeleton h-4 w-24" /><i class="tl-skeleton h-9 w-full" /></div>
      </CardContent>
    </Card>
    <Card class="shadow-xs">
      <CardHeader class="space-y-2"><i class="tl-skeleton h-4 w-16" /><i class="tl-skeleton h-3 w-full max-w-md" /></CardHeader>
      <CardContent class="space-y-3"><i class="tl-skeleton h-4 w-40" /><i class="tl-skeleton h-8 w-32" /></CardContent>
    </Card>
  </div>
</template>
