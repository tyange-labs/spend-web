<script setup lang="ts">
import type { Occurrence } from "@/lib/aggregate";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { signed } from "@/lib/format";

defineProps<{ items: Occurrence[]; note?: string }>();
const md = (d: string) => { const [, m, day] = d.split("-"); return `${Number(m)}/${Number(day)}`; };
</script>

<template>
  <Card class="shadow-xs">
    <CardHeader><CardTitle class="text-sm">다가오는 일정</CardTitle></CardHeader>
    <CardContent>
      <p v-if="items.length === 0" class="text-muted-foreground text-sm">남은 일정이 없어요.</p>
      <ol class="space-y-4">
        <li v-for="i in items" :key="i.date + i.title" class="flex items-center gap-3">
          <span class="text-muted-foreground w-12 shrink-0 rounded-md border py-1 text-center text-xs font-medium">{{ md(i.date) }}</span>
          <span class="flex-1 text-sm font-medium">{{ i.title }}<span v-if="i.repeat" class="text-muted-foreground ml-1.5 text-xs font-normal">매월</span></span>
          <span v-if="i.amount !== 0" :class="['tabular text-sm', i.kind === 'income' ? 'text-success' : '']">{{ signed(i.amount) }}</span>
        </li>
      </ol>
      <p v-if="note" class="bg-muted text-muted-foreground mt-5 rounded-lg p-3 text-xs leading-relaxed">{{ note }}</p>
    </CardContent>
  </Card>
</template>
