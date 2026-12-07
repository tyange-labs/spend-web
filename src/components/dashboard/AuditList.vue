<script setup lang="ts">
import type { AuditEntry } from "@/api/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { shortTime } from "@/lib/format";

defineProps<{ rows: AuditEntry[] }>();
</script>

<template>
  <Card v-if="rows.length > 0" class="shadow-xs">
    <CardHeader><CardTitle class="text-sm">최근 변경</CardTitle></CardHeader>
    <CardContent>
      <ul class="divide-y text-sm">
        <li v-for="r in rows" :key="r.audit_id" class="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2">
          <span class="tabular text-muted-foreground w-24 shrink-0 text-xs">{{ shortTime(r.at) }}</span>
          <span class="font-medium">{{ r.action }}</span>
          <span class="text-muted-foreground flex-1 truncate text-xs">{{ r.summary }}</span>
          <span class="bg-muted rounded-md px-1.5 py-0.5 text-xs">{{ r.actor }}</span>
        </li>
      </ul>
    </CardContent>
  </Card>
</template>
