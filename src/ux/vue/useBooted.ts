import { type Ref, ref, watch } from "vue";

// "첫 화면이 모두 준비됐는가". 한 번 참이 되면 그대로 둔다(래치).
// 이게 참이 되기 전에는 화면 전체를 뼈대 하나로 덮고, 참이 되면 교차 페이드 한 번으로 바꾼다.
// 일부(엔트리)만 먼저 나타나고 나머지가 뒤따르면 단계마다 화면이 바뀌어 끊겨 보인다(녹화로 확인한 "깜빡임"의 원인).
//
//   const booted = useBooted(() => ready.value && (!team.value.length || !!analysis.value || !!error.value));
//   <CrossfadeSwap :loading="!booted"> …
//
// 부팅 이후(엔트리가 비었다가 처음 채워질 때 등)에 일부만 기다릴 때는 그 자리에만 부분 뼈대를 쓴다(래치라서 전체 뼈대로 돌아가지 않는다).
export function useBooted(isReady: () => boolean): Ref<boolean> {
  const booted = ref(false);
  watch(isReady, (ok) => ok && (booted.value = true), { immediate: true });
  return booted;
}
