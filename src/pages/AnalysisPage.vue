<script setup lang="ts">
import { ArrowLeft } from "@lucide/vue";
import { onMounted } from "vue";
import { useRouter } from "vue-router";
import CategoryTotals from "@/components/dashboard/CategoryTotals.vue";
import DailyBars from "@/components/dashboard/DailyBars.vue";
import { Button } from "@/components/ui/button";
import HeaderTools from "@/components/HeaderTools.vue";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CrossfadeSwap from "@/ux/vue/CrossfadeSwap.vue";
import Reveal from "@/ux/vue/Reveal.vue";
import { useBooted } from "@/ux/vue/useBooted";
import { useSections } from "@/stores/sections";
import { useDashboard } from "@/useDashboard";

const router = useRouter();
const sec = useSections();
const d = useDashboard();
onMounted(d.load);
const booted = useBooted(() => !d.loading.value || !!d.error.value);
// 일별 차트의 "결제 내역 보기" 버튼: 그날 영역으로 간다.
const goPayments = (day: string) => router.push({ name: "payments", query: { day } });
</script>

<template>
  <div class="min-h-screen">
    <header class="bg-background/80 sticky top-0 z-10 border-b backdrop-blur">
      <div class="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div class="flex items-center gap-2">
          <Button v-if="sec.canOpen('dashboard')" variant="ghost" size="icon" aria-label="돌아가기" @click="router.push({ name: 'dashboard' })"><ArrowLeft class="size-4" /></Button>
          <h1 class="text-sm font-semibold">분석</h1>
        </div>
        <HeaderTools>
          <span class="tabular text-muted-foreground mr-1 hidden text-xs sm:inline">{{ d.period.value.label }}</span>
          <Tabs v-model="d.unit.value" class="mr-1">
            <TabsList class="h-7"><TabsTrigger value="day" class="px-2 text-xs">일별</TabsTrigger><TabsTrigger value="week" class="px-2 text-xs">주별</TabsTrigger></TabsList>
          </Tabs>
        </HeaderTools>
      </div>
    </header>

    <main class="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div v-if="d.error.value" class="border-destructive/40 bg-destructive/5 text-destructive mb-4 rounded-lg border p-4 text-sm">
        불러오지 못했어요: {{ d.error.value }}
        <Button variant="outline" size="sm" class="ml-3" @click="d.load()">다시 시도</Button>
      </div>
      <CrossfadeSwap :loading="!booted">
        <template #skeleton>
          <section class="grid gap-4 xl:grid-cols-5" role="status" aria-label="불러오는 중">
            <Card class="shadow-xs xl:col-span-3"><CardHeader><i class="tl-skeleton h-4 w-20" /></CardHeader><CardContent><i class="tl-skeleton h-[200px] w-full" /></CardContent></Card>
            <Card class="shadow-xs xl:col-span-2"><CardHeader><i class="tl-skeleton h-4 w-28" /></CardHeader><CardContent><i class="tl-skeleton tl-skeleton--circle mx-auto size-44" /></CardContent></Card>
          </section>
        </template>
        <section v-if="!d.error.value" class="grid gap-4 xl:grid-cols-5">
          <Reveal :index="0" class="xl:col-span-3"><DailyBars :rows="d.chartRows.value" :unit="d.unit.value" @open="goPayments" :can-open="sec.visible('payments')" /></Reveal>
          <Reveal :index="1" class="xl:col-span-2"><CategoryTotals :rows="d.categories.value" :range-label="d.period.value.label" /></Reveal>
        </section>
      </CrossfadeSwap>
    </main>
  </div>
</template>
