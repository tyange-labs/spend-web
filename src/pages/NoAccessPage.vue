<script setup lang="ts">
import { useRouter } from "vue-router";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/stores/auth";

const auth = useAuth();
const router = useRouter();
const logout = () => { auth.logout(); router.push({ name: "login" }); };
</script>

<template>
  <div class="grid min-h-screen place-items-center px-4">
    <div class="space-y-4 text-center">
      <h1 class="text-base font-semibold">볼 수 있는 화면이 없어요</h1>
      <p class="text-muted-foreground text-sm">관리자가 이 키로 볼 수 있는 화면을 아직 열지 않았어요.</p>
      <Button variant="outline" @click="logout">로그아웃</Button>
    </div>
  </div>
</template>
