<script setup lang="ts">
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { toast } from "vue-sonner";
import { ApiError } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/stores/auth";

const auth = useAuth();
const router = useRouter();
const route = useRoute();
const userId = ref("");
const password = ref("");
const apiKey = ref("");
const mode = ref<"key" | "password">("key");
const busy = ref(false);

async function submit() {
  busy.value = true;
  try {
    if (mode.value === "key") await auth.loginWithKey(apiKey.value.trim());
    else await auth.login(userId.value.trim(), password.value);
    await router.replace(typeof route.query.next === "string" && route.query.next.startsWith("/") ? route.query.next : "/");
  } catch (e) {
    toast.error(e instanceof ApiError && e.status === 429 ? "시도가 너무 많아요. 잠시 뒤에 다시 해 주세요." : mode.value === "key" ? "키가 맞지 않거나 관리자 권한이 없어요." : "로그인에 실패했어요. 아이디와 비밀번호를 확인해 주세요.");
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="grid min-h-screen place-items-center px-4">
    <Card class="w-full max-w-sm shadow-xs">
      <CardHeader>
        <CardTitle>소비 대시보드</CardTitle>
        <CardDescription>API 키 또는 tyange-cms 계정으로 로그인하세요.</CardDescription>
      </CardHeader>
      <CardContent>
        <form class="space-y-4" @submit.prevent="submit">
          <template v-if="mode === 'key'">
            <div class="space-y-2"><Label for="key">API 키</Label><Input id="key" v-model="apiKey" type="password" autocomplete="off" placeholder="tyk_…" required /></div>
          </template>
          <template v-else>
          <div class="space-y-2"><Label for="uid">아이디</Label><Input id="uid" v-model="userId" autocomplete="username" required /></div>
          <div class="space-y-2"><Label for="pw">비밀번호</Label><Input id="pw" v-model="password" type="password" autocomplete="current-password" required /></div>
          </template>
          <Button type="submit" class="w-full" :disabled="busy">{{ busy ? "로그인 중…" : "로그인" }}</Button>
          <button type="button" class="text-muted-foreground w-full text-center text-xs underline" @click="mode = mode === 'key' ? 'password' : 'key'">{{ mode === "key" ? "아이디·비밀번호로 로그인" : "API 키로 로그인" }}</button>
        </form>
      </CardContent>
    </Card>
  </div>
</template>
