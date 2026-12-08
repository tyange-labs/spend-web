import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { request, setToken, setUnauthorizedHandler, USE_MOCK } from "@/api/client";
import type { LoginResponse } from "@/api/types";
import { usePermissions } from "@/stores/permissions";

const KEY = "spend.token";
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (t: string | null) => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch { /* 저장 못 해도 이번 세션은 동작 */ } };

export const useAuth = defineStore("auth", () => {
  const token = ref<string | null>(USE_MOCK ? "mock" : read());
  const role = ref<string>("");
  const loggedIn = computed(() => token.value !== null);
  setToken(token.value);

  async function login(userId: string, password: string) {
    const res = await request<LoginResponse>("/login", { method: "POST", body: { user_id: userId, password } });
    token.value = res.access_token;
    role.value = res.user_role;
    setToken(res.access_token);
    write(res.access_token);
  }

  /** API 키로 로그인: 키를 Bearer로 보내 보고, 관리자 전용 API가 열리면 저장한다. */
  async function loginWithKey(key: string) {
    setToken(key);
    try {
      await request("/spend/permissions");
    } catch (e) {
      setToken(null);
      throw e;
    }
    token.value = key;
    role.value = "api-key";
    write(key);
  }

  function logout() {
    token.value = null;
    role.value = "";
    setToken(null);
    write(null);
    usePermissions().reset();
  }

  setUnauthorizedHandler(logout);
  return { token, role, loggedIn, login, loginWithKey, logout };
});
