<script setup lang="ts">
import { ArrowLeft } from "@lucide/vue";
import { useRouter } from "vue-router";
import SpendCalendar from "@/components/calendar/SpendCalendar.vue";
import { Button } from "@/components/ui/button";

const router = useRouter();
</script>

<template>
  <div class="min-h-screen">
    <header class="bg-background/80 sticky top-0 z-10 border-b backdrop-blur">
      <div class="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:px-6">
        <Button variant="ghost" size="icon" aria-label="돌아가기" @click="router.push({ name: 'dashboard' })"><ArrowLeft class="size-4" /></Button>
        <h1 class="text-sm font-semibold">소비 캘린더</h1>
      </div>
    </header>
    <main class="mx-auto max-w-6xl px-4 py-6 sm:px-6"><SpendCalendar /></main>
  </div>
</template>
