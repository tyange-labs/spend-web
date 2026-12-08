<script setup lang="ts">
import type { Spend } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { ChevronRight } from "@lucide/vue";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { shortTime } from "@/lib/format";

defineProps<{ rows: Spend[] }>();
defineEmits<{ more: [] }>();
</script>

<template>
  <Card class="shadow-xs">
    <CardHeader>
      <CardTitle class="text-sm">최근 결제</CardTitle>
      <CardAction><Button variant="ghost" size="sm" class="text-muted-foreground -mr-2 h-7 gap-0.5 px-2 text-xs" @click="$emit('more')">더보기<ChevronRight class="size-3.5" /></Button></CardAction>
    </CardHeader>
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead class="pl-6">시각</TableHead><TableHead>가맹점</TableHead><TableHead>분류</TableHead><TableHead class="pr-6 text-right">금액</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-if="rows.length === 0"><TableCell colspan="4" class="text-muted-foreground py-8 text-center">이 기간 결제가 없어요.</TableCell></TableRow>
        <TableRow v-for="r in rows" :key="r.spend_id">
          <TableCell class="tabular text-muted-foreground pl-6">{{ shortTime(r.spent_at) }}</TableCell>
          <TableCell class="font-medium">{{ r.merchant }}</TableCell>
          <TableCell><Badge variant="outline" class="font-normal">{{ r.category }}</Badge></TableCell>
          <TableCell class="tabular pr-6 text-right">{{ r.amount.toLocaleString() }}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </Card>
</template>
