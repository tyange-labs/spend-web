<script setup lang="ts">
import { useDark, useToggle } from "@vueuse/core";
import { ArrowLeft, ChartColumn, List, ListChecks, LogOut, Moon, Settings, Sun } from "@lucide/vue";
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/stores/auth";
import { useSections } from "@/stores/sections";
import { cn } from "@/lib/utils";

/**
 * 모든 화면이 쓰는 헤더. 왼쪽은 (돌아가기) + 제목, 오른쪽은 이 키로 볼 수 있는 화면으로 가는 아이콘 + 다크 모드 + 로그아웃.
 * 화면마다 달라지는 것은 `title`·`back`·`wide`와 `extra` 슬롯(분석의 일별/주별 같은 화면 전용 도구)뿐이다.
 */
const props = defineProps<{
  /** 없으면 서비스 이름(대시보드 첫 화면) */
  title?: string;
  /** 돌아가기 대상 라우트 이름. 없으면 대시보드(열 수 없으면 버튼을 숨김). 대시보드 자신은 `false` */
  back?: string | false;
  /** 본문 폭에 맞춰 넓게(max-w-6xl) */
  wide?: boolean;
}>();

const auth = useAuth();
const sec = useSections();
const router = useRouter();
const route = useRoute();
const isDark = useDark();
const toggleDark = useToggle(isDark);
const logout = () => { auth.logout(); router.push({ name: "login" }); };

const backTo = computed(() => (props.back === false ? null : (props.back ?? "dashboard")));
const showBack = computed(() => backTo.value !== null && sec.canOpen(backTo.value));

// 어느 화면에서나 같은 순서로 보인다. 이 키로 볼 수 없는 화면은 빠지고, 지금 있는 화면은 눌린 모양으로 표시한다.
const nav = computed(() => [
  { name: "analysis", label: "분석", icon: ChartColumn },
  { name: "checklist", label: "출납 체크리스트", icon: ListChecks },
  { name: "payments", label: "결제 내역", icon: List },
  { name: "settings", label: "설정", icon: Settings },
].filter((n) => sec.canOpen(n.name)));
</script>

<template>
  <header class="bg-background/80 sticky top-0 z-10 border-b backdrop-blur">
    <div :class="cn('mx-auto flex items-center justify-between gap-2 px-4 py-3 sm:px-6', wide ? 'max-w-6xl' : 'max-w-3xl')">
      <div class="flex min-w-0 items-center gap-2">
        <Button v-if="showBack" variant="ghost" size="icon" aria-label="돌아가기" @click="router.push({ name: backTo! })"><ArrowLeft class="size-4" /></Button>
        <template v-if="title"><h1 class="truncate text-sm font-semibold">{{ title }}</h1></template>
        <template v-else>
          <div class="bg-foreground text-background grid size-7 shrink-0 place-items-center rounded-md text-xs font-bold">₩</div>
          <span class="truncate text-sm font-semibold">돈 대시보드</span>
        </template>
      </div>
      <div class="flex shrink-0 items-center gap-0.5">
        <slot name="extra" />
        <Button
          v-for="n in nav" :key="n.name" variant="ghost" size="icon" :aria-label="n.label" :aria-current="route.name === n.name ? 'page' : undefined"
          :class="route.name === n.name && 'bg-muted'" @click="router.push({ name: n.name })"
        ><component :is="n.icon" class="size-4" /></Button>
        <Button variant="ghost" size="icon" aria-label="다크 모드" @click="toggleDark()"><Sun v-if="isDark" class="size-4" /><Moon v-else class="size-4" /></Button>
        <Button variant="ghost" size="icon" aria-label="로그아웃" @click="logout"><LogOut class="size-4" /></Button>
      </div>
    </div>
  </header>
</template>
