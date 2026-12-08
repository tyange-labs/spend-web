<script setup lang="ts">
import { Card, CardContent, CardHeader } from "@/components/ui/card";
</script>

<template>
  <!-- 실제 대시보드와 같은 배치(제목, 카드 3장, 차트, 도넛). 카드 겉모양은 그대로 두고 안쪽만 뼈대로 채운다. -->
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

    <section class="grid gap-4 xl:grid-cols-5">
      <Card class="shadow-xs xl:col-span-3">
        <CardHeader><i class="tl-skeleton h-4 w-20" /></CardHeader>
        <CardContent><i class="tl-skeleton h-[200px] w-full" /></CardContent>
      </Card>
      <Card class="shadow-xs xl:col-span-2">
        <CardHeader><i class="tl-skeleton h-4 w-28" /></CardHeader>
        <CardContent class="flex flex-col items-center gap-5 sm:flex-row">
          <i class="tl-skeleton tl-skeleton--circle size-44 shrink-0" />
          <div class="w-full flex-1 space-y-3">
            <i v-for="n in 4" :key="n" class="tl-skeleton h-4 w-full" />
          </div>
        </CardContent>
      </Card>
    </section>
  </div>
</template>
