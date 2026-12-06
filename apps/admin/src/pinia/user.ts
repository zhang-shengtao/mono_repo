import type { AdminProfile, FileInfo, LoginBody, LoginResult } from "@atoms/shared";
import { fetchProfile, fetchRoutes, login as loginApi, logout as logoutApi } from "@/api/auth";
import { fileDetail, saveAvatar } from "@/api/files";
import router from "@/router";
import { buildRoutes, type AppMenuNode } from "@/router/dynamic";
import { clearToken, getToken, setToken } from "@/utils/request";

const DEFAULT_PROFILE: AdminProfile = {
  user_id: 0,
  parent_id: 0,
  avatar_file_id: null,
  account: "",
  nickname: "管理员",
  status: "normal",
};
// 文件签名有效期为 5 分钟，页面重新挂载时提前刷新。
const AVATAR_CACHE_MS = 4 * 60 * 1000;

function menuArr(nodes: AppMenuNode[]): AppMenuNode[] {
  const result: AppMenuNode[] = [];

  for (const node of nodes) {
    if (node.meta?.hidden === true) continue;

    if (node.path === "/" && node.children?.length) {
      result.push(...menuArr(node.children));
      continue;
    }

    result.push(node.children?.length ? { ...node, children: menuArr(node.children) } : node);
  }

  return result;
}

export default defineStore("user", () => {
  const token = ref(getToken());
  const isLogged = computed(() => Boolean(token.value));

  const userInfo = reactive<AdminProfile>({ ...DEFAULT_PROFILE });
  const avatarUrl = ref("");
  let avatarRefreshAt = 0;
  let avatarRequest: Promise<void> | undefined;

  const profile = computed<AdminProfile | null>(() => (userInfo.user_id > 0 ? userInfo : null));

  const routesReady = ref(false);

  const menuList = ref<AppMenuNode[]>([]);

  const removers: (() => void)[] = [];

  function applyProfile(value: AdminProfile | null) {
    const nextProfile = value ?? DEFAULT_PROFILE;
    const avatarChanged = nextProfile.user_id !== userInfo.user_id || nextProfile.avatar_file_id !== userInfo.avatar_file_id;
    Object.assign(userInfo, nextProfile);
    userInfo.nickname = value?.nickname?.trim() || value?.account || DEFAULT_PROFILE.nickname;
    if (avatarChanged) {
      avatarRequest = undefined;
      avatarRefreshAt = 0;
      avatarUrl.value = "";
      void refreshAvatar();
    }
  }

  function refreshAvatar() {
    const id = userInfo.avatar_file_id;
    if (!token.value || !id || Date.now() < avatarRefreshAt) return;
    if (avatarRequest) return avatarRequest;

    const request = fileDetail(id)
      .then(({ url }) => {
        if (avatarRequest !== request) return;
        avatarUrl.value = url;
        avatarRefreshAt = Date.now() + AVATAR_CACHE_MS;
      })
      .catch(() => {
        // 请求层已提示错误，头像组件会显示昵称首字。
      })
      .finally(() => {
        if (avatarRequest === request) avatarRequest = undefined;
      });
    avatarRequest = request;
    return request;
  }

  async function updateAvatar(file: Pick<FileInfo, "id" | "url">) {
    const currentToken = token.value;
    await saveAvatar(file.id);
    if (token.value !== currentToken) return false;

    avatarRequest = undefined;
    avatarRefreshAt = Date.now() + AVATAR_CACHE_MS;
    avatarUrl.value = file.url;
    userInfo.avatar_file_id = file.id;
    return true;
  }

  async function login(body: LoginBody): Promise<LoginResult> {
    const result = await loginApi(body, { silent: true });
    setToken(result.token);
    token.value = result.token;
    applyProfile(await fetchProfile({ silent: true }).catch(() => null));
    return result;
  }

  async function loadProfile() {
    if (!token.value) return null;
    applyProfile(await fetchProfile({ silent: true }));
    return profile.value;
  }

  async function loadRoutes() {
    const result = await fetchRoutes({ silent: true });
    const { routes, menuTree } = buildRoutes(result.list);

    removeDynamicRoutes();
    routes.forEach((route) => {
      removers.push(router.addRoute(route));
    });

    menuList.value = menuArr(menuTree);
    routesReady.value = true;
  }

  function removeDynamicRoutes() {
    while (removers.length > 0) removers.pop()?.();
  }

  async function logout() {
    try {
      await logoutApi({ silent: true });
    } catch {
      // 令牌过期 / 会话不存在都按退出成功处理
    }
    reset();
  }

  function reset() {
    clearToken();
    token.value = "";
    applyProfile(null);
    removeDynamicRoutes();
    routesReady.value = false;
    menuList.value = [];
  }

  return {
    token,
    profile,
    isLogged,
    routesReady,
    userInfo,
    avatarUrl,
    menuList,
    login,
    loadProfile,
    loadRoutes,
    refreshAvatar,
    updateAvatar,
    logout,
    reset,
  };
});
