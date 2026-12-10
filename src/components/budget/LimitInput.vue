<script setup lang="ts">
import { computed } from "vue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseLimit } from "@/lib/budget";

// 카테고리 월 예산 한 칸: 금액 입력 + "한도 없음" 버튼(누르면 칸을 비운다 = 한도 없음). 비어 있으면 버튼이 눌린 모양이다.
const model = defineModel<string>({ required: true });
defineProps<{ label: string; disabled?: boolean }>();
const none = computed(() => parseLimit(model.value) === null);
</script>

<template>
  <div class="flex items-center gap-2">
    <Input v-model="model" type="text" inputmode="numeric" :aria-label="`${label} 월 예산(원)`" :aria-invalid="parseLimit(model) === undefined" :disabled="disabled" class="tabular min-w-0 flex-1 rounded-none border-0 border-b bg-transparent px-0 text-right shadow-none focus-visible:ring-0 dark:bg-transparent" />
    <Button type="button" size="sm" :variant="none ? 'secondary' : 'ghost'" :aria-pressed="none" :disabled="disabled" @click="model = ''">한도 없음</Button>
  </div>
</template>
