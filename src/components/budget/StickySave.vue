<script setup lang="ts">
import { Button } from "@/components/ui/button";

// 하위 화면의 저장 버튼. 바뀐 게 있을 때만 화면 아래에 떠 있고(눌러야 할 때만 보인다), 자리를 차지하지 않는다.
defineProps<{ show: boolean; saving: boolean; problem?: string | null }>();
const emit = defineEmits<{ save: [] }>();
</script>

<template>
  <div class="pointer-events-none sticky bottom-0 -mx-4 flex min-h-14 items-end justify-end gap-3 px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6">
    <Transition enter-active-class="transition duration-200" enter-from-class="translate-y-2 opacity-0" leave-active-class="transition duration-150" leave-to-class="translate-y-2 opacity-0">
      <div v-if="show" class="pointer-events-auto flex items-center gap-3">
        <span v-if="problem" class="text-destructive bg-background max-w-60 rounded-md px-2 py-1 text-xs shadow-sm">{{ problem }}</span>
        <Button class="shadow-lg" :disabled="saving || !!problem" @click="emit('save')">{{ saving ? "저장 중…" : "저장" }}</Button>
      </div>
    </Transition>
  </div>
</template>
