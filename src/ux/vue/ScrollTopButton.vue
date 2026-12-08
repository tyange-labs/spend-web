<script setup lang="ts">
import { AnimatePresence, m } from "motion-v";
import { computed, onMounted, onUnmounted, ref } from "vue";
import { SPRING, smoothScrollTo } from "../core/motion";

// 긴 화면 아래에서 맨 위로 돌아가는 작은 유리 원형 버튼. 하단에 sticky로 떠 있다.
// 맨 위 근처(showAfter px 안)가 보이는 동안은 돌아갈 곳이 바로 거기라서 숨긴다. 자리(2.75rem)는 늘 차지해서 나타나고 사라져도 아래 내용이 밀리지 않는다.
// 긴 화면 하나당 하나만 둔다(펼침 블록마다 두면 겹친다).
const props = withDefaults(defineProps<{ showAfter?: number; bottom?: string; label?: string }>(), { showAfter: 160, bottom: "7rem", label: "맨 위로" });

const y = ref(0);
const onScroll = () => (y.value = window.scrollY);
onMounted(() => {
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
});
onUnmounted(() => window.removeEventListener("scroll", onScroll));
const visible = computed(() => y.value > props.showAfter);
</script>

<template>
  <div class="dock" :style="{ bottom }">
    <AnimatePresence :initial="false">
      <m.button
        v-if="visible"
        type="button"
        class="tl-fab tl-fab--icon tl-glass"
        :aria-label="label"
        :title="label"
        :initial="{ opacity: 0, scale: 0.7, y: 8 }"
        :animate="{ opacity: 1, scale: 1, y: 0 }"
        :exit="{ opacity: 0, scale: 0.7, y: 8 }"
        :while-tap="{ scale: 0.92 }"
        :transition="SPRING.tap"
        style="animation: none"
        @click="smoothScrollTo(0)"
      >
        <slot>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10 16V4M4.5 9.5 10 4l5.5 5.5" />
          </svg>
        </slot>
      </m.button>
    </AnimatePresence>
  </div>
</template>

<style scoped>
.dock {
  position: sticky;
  z-index: var(--tl-z-sticky);
  display: flex;
  justify-content: center;
  height: 2.75rem;
  pointer-events: none;
}
</style>
