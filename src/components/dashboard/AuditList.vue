<script setup lang="ts">
import type { AuditEntry } from "@/api/types";
import { shortTime } from "@/lib/format";

defineProps<{ rows: AuditEntry[] }>();
</script>

<template>
  <p v-if="rows.length === 0" class="text-muted-foreground text-sm">아직 변경 기록이 없어요.</p>
  <ul v-else class="divide-y text-sm">
    <li v-for="r in rows" :key="r.audit_id" class="space-y-1 py-3">
      <div class="flex items-baseline justify-between gap-3">
        <span class="font-medium">{{ r.action }}</span>
        <span class="tabular text-muted-foreground shrink-0 text-xs">{{ shortTime(r.at) }}</span>
      </div>
      <p class="text-muted-foreground text-xs leading-relaxed break-words">{{ r.summary }}</p>
      <span class="bg-muted inline-block rounded-md px-1.5 py-0.5 text-xs">{{ r.actor }}</span>
    </li>
  </ul>
</template>
