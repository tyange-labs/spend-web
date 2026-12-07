<script setup lang="ts">
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { CategoryRow } from "@/lib/aggregate";
import { levelOf, percent } from "@/lib/format";

defineProps<{ rows: CategoryRow[]; note: string }>();
const bar = { ok: "bg-foreground", warn: "bg-warning", over: "bg-destructive" } as const;
</script>

<template>
  <Card class="shadow-xs">
    <CardHeader>
      <CardTitle class="text-sm">카테고리 한도</CardTitle>
      <CardAction><span class="text-muted-foreground text-xs">{{ note }}</span></CardAction>
    </CardHeader>
    <CardContent>
      <p v-if="rows.length === 0" class="text-muted-foreground text-sm">아직 한도가 없어요.</p>
      <ul class="space-y-4">
        <li v-for="c in rows" :key="c.category">
          <div class="mb-1.5 flex items-center justify-between text-sm">
            <span class="font-medium">{{ c.category }}</span>
            <span class="tabular text-muted-foreground text-xs">
              {{ c.used.toLocaleString() }}<template v-if="c.limit !== null"> / {{ c.limit.toLocaleString() }} · {{ percent(c.used, c.limit) }}%</template><template v-else> · 한도 없음</template>
            </span>
          </div>
          <Progress v-if="c.limit !== null" :model-value="Math.min(100, percent(c.used, c.limit))" class="bg-muted" :indicator-class="bar[levelOf(c.used, c.limit)]" />
        </li>
      </ul>
    </CardContent>
  </Card>
</template>
