<script setup lang="ts">
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CategoryTotal } from "@/lib/aggregate";
import { won } from "@/lib/format";

defineProps<{ rows: CategoryTotal[]; rangeLabel: string }>();
</script>

<template>
  <Card class="shadow-xs">
    <CardHeader>
      <CardTitle class="text-sm">카테고리별 소비</CardTitle>
      <CardAction><span class="text-muted-foreground text-xs">{{ rangeLabel }}</span></CardAction>
    </CardHeader>
    <CardContent>
      <p v-if="rows.length === 0" class="text-muted-foreground text-sm">이 기간에 쓴 내역이 없어요.</p>
      <ul class="space-y-4">
        <li v-for="c in rows" :key="c.category">
          <div class="mb-1.5 flex items-baseline justify-between text-sm">
            <span class="font-medium">{{ c.category }}<span class="text-muted-foreground ml-1.5 text-xs font-normal">{{ c.count }}건</span></span>
            <span class="tabular text-xs"><span class="text-sm font-medium">{{ won(c.used) }}</span><span class="text-muted-foreground ml-1.5">{{ c.share }}%</span></span>
          </div>
          <div class="bg-muted h-2 overflow-hidden rounded-full"><div class="bg-foreground h-full rounded-full" :style="{ width: `${c.share}%` }" /></div>
        </li>
      </ul>
    </CardContent>
  </Card>
</template>
