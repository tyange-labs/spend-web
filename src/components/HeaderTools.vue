<script setup lang="ts">
import { useDark, useToggle } from "@vueuse/core";
import { LogOut, Moon, Sun } from "@lucide/vue";
import { useRouter } from "vue-router";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/stores/auth";

// 모든 화면 헤더 오른쪽에 두는 공통 도구(다크 모드·로그아웃). 대시보드에 못 들어가는 키(파트너)도 쓸 수 있어야 한다.
const auth = useAuth();
const router = useRouter();
const isDark = useDark();
const toggleDark = useToggle(isDark);
const logout = () => { auth.logout(); router.push({ name: "login" }); };
</script>

<template>
  <div class="flex items-center gap-1">
    <slot />
    <Button variant="ghost" size="icon" aria-label="다크 모드" @click="toggleDark()"><Sun v-if="isDark" class="size-4" /><Moon v-else class="size-4" /></Button>
    <Button variant="ghost" size="icon" aria-label="로그아웃" @click="logout"><LogOut class="size-4" /></Button>
  </div>
</template>
