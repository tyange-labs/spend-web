<script setup lang="ts">

import { onMounted } from "vue";
import { useRouter } from "vue-router";
import CategoryTotals from "@/components/dashboard/CategoryTotals.vue";
import DailyBars from "@/components/dashboard/DailyBars.vue";
import AppHeader from "@/components/AppHeader.vue";
import { Button } from "@/components/ui/button";
import { FileText, PiggyBank } from "@lucide/vue";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";
import Reveal from "@/ux/vue/Reveal.vue";
import { useBooted } from "@/ux/vue/useBooted";
import { usePermissions } from "@/stores/permissions";
import { useDashboard } from "@/useDashboard";

const router = useRouter();
const perms = usePermissions();
const d = useDashboard();
onMounted(d.load);
const booted = useBooted(() => !d.loading.value || !!d.error.value);
// 일별 차트의 "결제 내역 보기" 버튼: 그날 영역으로 간다.
const goPayments = (day: string) => router.push({ name: "payments", query: { day } });
</script>

<template>
  <div class="min-h-screen">
    <AppHeader title="분석" wide>
      <template #extra>
        <span class="tabular text-muted-foreground mr-1 hidden text-xs sm:inline">{{ d.period.value.label }}</span>
        <Tabs v-model="d.unit.value" class="mr-1">
          <TabsList class="h-7"><TabsTrigger value="day" class="px-2 text-xs">일별</TabsTrigger><TabsTrigger value="week" class="px-2 text-xs">주별</TabsTrigger></TabsList>
        </Tabs>
      </template>
    </AppHeader>

    <main class="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div v-if="d.error.value" class="border-destructive/40 bg-destructive/5 text-destructive mb-4 rounded-lg border p-4 text-sm">
        불러오지 못했어요: {{ d.error.value }}
        <Button variant="outline" size="sm" class="ml-3" @click="d.load()">다시 시도</Button>
      </div>
      <div v-if="perms.can('reports:read') || perms.canAny(['budgets:read', 'budgets:write'])" class="mb-4 flex flex-wrap gap-2">
        <Button v-if="perms.can('reports:read')" variant="outline" size="sm" @click="router.push({ name: 'reports' })"><FileText class="mr-1 size-4" />평가 보고서</Button>
        <Button v-if="perms.canAny(['budgets:read', 'budgets:write'])" variant="outline" size="sm" @click="router.push({ name: 'budgets' })"><PiggyBank class="mr-1 size-4" />예산</Button>
      </div>
      <CrossfadeSwap :loading="!booted">
        <template #skeleton>
          <section class="grid gap-4 xl:grid-cols-5" role="status" aria-label="불러오는 중">
            <Card class="shadow-xs xl:col-span-3"><CardHeader><i class="tl-skeleton h-4 w-20" /></CardHeader><CardContent><i class="tl-skeleton h-[200px] w-full" /></CardContent></Card>
            <Card class="shadow-xs xl:col-span-2"><CardHeader><i class="tl-skeleton h-4 w-28" /></CardHeader><CardContent><i class="tl-skeleton tl-skeleton--circle mx-auto size-44" /></CardContent></Card>
          </section>
        </template>
        <section v-if="!d.error.value" class="grid gap-4 xl:grid-cols-5">
          <Reveal :index="0" class="xl:col-span-3"><DailyBars :rows="d.chartRows.value" :unit="d.unit.value" @open="goPayments" :can-open="perms.can('payments:read')" /></Reveal>
          <Reveal :index="1" class="xl:col-span-2"><CategoryTotals :rows="d.categories.value" :range-label="d.period.value.label" /></Reveal>
        </section>
      </CrossfadeSwap>
    </main>
  </div>
</template>
