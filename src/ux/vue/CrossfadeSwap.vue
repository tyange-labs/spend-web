<script setup lang="ts">
import { AnimatePresence, m } from "motion-v";
import { CROSSFADE } from "../core/motion";

// 뼈대 ↔ 내용 교차 페이드. 둘이 겹쳐서 같은 시간 동안 반대로 움직인다(popLayout) — 먼저 사라지고 나서 나타나게(wait) 하면
// 그 사이에 둘 다 안 보이는 순간이 생겨 깜빡인다. 안의 블록은 Reveal로 위치만 차례로 떠오르게 한다.
//   <CrossfadeSwap :loading="!booted"><template #skeleton><PageSkeleton/></template> <RealContent/></CrossfadeSwap>
// 뼈대는 실제 내용보다 낮게 잡고(나가는 동안 popLayout이 절대 위치로 빼낸다), 같은 배치·같은 겉모양으로 만든다.
// CSS판: .tl-swap[data-state="loading|ready"] (둘 다 렌더링해 두는 방식).
defineProps<{ loading: boolean }>();
</script>

<template>
  <AnimatePresence as="div" mode="popLayout" :initial="false" style="position: relative">
    <m.div v-if="loading" key="skeleton" :exit="{ opacity: 0 }" :transition="CROSSFADE">
      <slot name="skeleton" />
    </m.div>
    <m.div v-else key="content" :initial="{ opacity: 0 }" :animate="{ opacity: 1 }" :transition="CROSSFADE">
      <slot />
    </m.div>
  </AnimatePresence>
</template>
