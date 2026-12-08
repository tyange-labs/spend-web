<script setup lang="ts">
// 줄 목록 모양의 뼈대. 줄 높이는 실제 줄(--row-h)과 같게 맞춰서 결과가 오면 자리가 튀지 않는다. shimmer는 css/motion.css의 .tl-skeleton.
withDefaults(defineProps<{ count?: number; rowHeight?: string }>(), { count: 7, rowHeight: "2.75rem" });
</script>

<template>
  <ul aria-hidden="true" class="rows" :style="{ '--row-h': rowHeight }">
    <li v-for="n in count" :key="n" class="row">
      <i class="tl-skeleton tl-skeleton--pill" style="width: 4rem; height: 1.25rem" />
      <i class="tl-skeleton tl-skeleton--pill" style="width: 3.5rem; height: 1.25rem; margin-left: auto" />
      <i class="tl-skeleton tl-skeleton--pill" style="width: 2.5rem; height: 1.25rem" />
    </li>
  </ul>
</template>

<style scoped>
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  display: flex;
  align-items: center;
  gap: var(--tl-space-3);
  min-height: var(--row-h);
  border-top: 1px solid var(--tl-border);
}
</style>
