<script setup lang="ts">
import { Card, CardContent, CardHeader } from "@/components/ui/card";
</script>

<template>
  <!-- 실제 대시보드와 같은 배치(제목, 카드 3장, 캘린더). 카드 겉모양은 그대로 두고 안쪽만 뼈대로 채운다. -->
  <div class="space-y-4" role="status" aria-label="불러오는 중">
    <div class="space-y-2">
      <i class="tl-skeleton h-7 w-40" />
      <i class="tl-skeleton h-4 w-56 max-w-full" />
    </div>

    <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card v-for="n in 3" :key="n" class="gap-2 py-5 shadow-xs">
        <CardContent class="space-y-3 px-5">
          <i class="tl-skeleton h-4 w-20" />
          <i class="tl-skeleton h-8 w-36" />
          <i class="tl-skeleton h-3 w-28" />
        </CardContent>
      </Card>
    </section>

    <section class="space-y-4">
      <div class="flex gap-2"><i v-for="n in 5" :key="n" class="tl-skeleton h-8 w-24 rounded-full" /></div>
      <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card class="shadow-xs"><CardContent><i class="tl-skeleton h-[420px] w-full" /></CardContent></Card>
        <Card class="shadow-xs"><CardHeader><i class="tl-skeleton h-4 w-24" /></CardHeader><CardContent class="space-y-3"><i v-for="n in 3" :key="n" class="tl-skeleton h-4 w-full" /></CardContent></Card>
      </div>
    </section>
  </div>
</template>
