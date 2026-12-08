<script setup lang="ts">
import { useSections } from "@/stores/sections";
import { ArrowLeft } from "@lucide/vue";
import { useRouter } from "vue-router";
import SpendCalendar from "@/components/calendar/SpendCalendar.vue";
import { Button } from "@/components/ui/button";
import HeaderTools from "@/components/HeaderTools.vue";

const router = useRouter();
const sec = useSections();
</script>

<template>
  <div class="min-h-screen">
    <header class="bg-background/80 sticky top-0 z-10 border-b backdrop-blur">
      <div class="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div class="flex items-center gap-2">
        <Button v-if="sec.canOpen('dashboard')" variant="ghost" size="icon" aria-label="돌아가기" @click="router.push({ name: 'dashboard' })"><ArrowLeft class="size-4" /></Button>
        <h1 class="text-sm font-semibold">소비 캘린더</h1>
        </div>
        <HeaderTools />
      </div>
    </header>
    <main class="mx-auto max-w-6xl px-4 py-6 sm:px-6"><SpendCalendar /></main>
  </div>
</template>
