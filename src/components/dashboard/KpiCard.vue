<script setup lang="ts">
import type { Component } from "vue";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

defineProps<{ title: string; value: string; sub?: string; icon?: Component; tone?: "default" | "good" | "warn" | "bad" }>();
</script>

<template>
  <Card class="gap-2 py-5 shadow-xs">
    <CardContent class="px-5">
      <div class="text-muted-foreground flex items-center justify-between text-sm">
        <span>{{ title }}</span>
        <slot name="action"><component :is="icon" v-if="icon" class="size-4" /></slot>
      </div>
      <div class="tabular mt-2 text-2xl font-semibold tracking-tight">{{ value }}</div>
      <p v-if="sub" :class="cn('mt-1 text-xs', tone === 'good' && 'text-success', tone === 'warn' && 'text-warning', tone === 'bad' && 'text-destructive', (!tone || tone === 'default') && 'text-muted-foreground')">{{ sub }}</p>
      <slot />
    </CardContent>
  </Card>
</template>
