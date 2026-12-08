import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { getPermissions } from "@/api/spend";
import type { PermissionList } from "@/api/types";

/** 이 키의 권한(`자원:동작`)을 들고 있는 곳. 화면 어디서나 `can("calendar:read")`처럼 한 함수로 묻는다. 서버가 같은 규칙으로 막으므로 화면은 보여 주기만 한다. */
export const usePermissions = defineStore("permissions", () => {
  const data = ref<PermissionList | null>(null);
  const loaded = computed(() => data.value !== null);

  async function load() {
    data.value = await getPermissions();
  }
  const reset = () => { data.value = null; };

  const can = (perm: string): boolean => data.value?.permissions.find((p) => p.id === perm)?.granted ?? false;
  /** 여럿 중 하나라도 가졌는가(필요한 권한을 안 적은 화면은 열려 있다) */
  const canAny = (perms?: readonly string[]): boolean => !perms || perms.length === 0 || perms.some(can);

  return { data, loaded, load, reset, can, canAny };
});
