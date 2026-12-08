<script setup lang="ts">

import SpendCalendar from "@/components/calendar/SpendCalendar.vue";
import AppHeader from "@/components/AppHeader.vue";

</script>

<template>
  <div class="min-h-screen">
    <AppHeader title="소비 캘린더" wide />
    <main class="mx-auto max-w-6xl px-4 py-6 sm:px-6"><SpendCalendar /></main>
  </div>
</template>
