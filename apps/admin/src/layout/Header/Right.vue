<script setup lang="ts">
  defineOptions({ name: "LayoutHeaderRight" });

  import { ElMessageBox } from "element-plus";
  import layoutData from "@/layout";
  import { userPinia } from "@/pinia";
  import { languages, locale, setLocale, t } from "@/i18";

  const router = useRouter();
  const userStore = userPinia();

  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen();

  const avatarText = computed(() => layoutData.userInfo.nickname.slice(0, 1) || "U");

  interface HeaderAction {
    key: string;
    icon: string;
    tip: string;
    run: () => void;
  }

  const allActions = computed<HeaderAction[]>(() => [
    {
      key: "search",
      icon: "Search",
      tip: t("搜索菜单 (Ctrl + K)"),
      run: () => {
        layoutData.commandOpen = true;
      },
    },
    {
      key: "fullscreen",
      icon: isFullscreen.value ? "Aim" : "FullScreen",
      tip: isFullscreen.value ? t("退出全屏") : t("全屏"),
      run: () => toggleFullscreen(),
    },
    {
      key: "theme",
      icon: layoutData.isDark ? "Sunny" : "Moon",
      tip: layoutData.isDark ? t("切换到浅色") : t("切换到深色"),
      run: () => {
        layoutData.theme = layoutData.isDark ? "light" : "dark";
      },
    },
    {
      key: "setting",
      icon: "Setting",
      tip: t("外观设置"),
      run: () => {
        layoutData.isSettingOpen = true;
      },
    },
  ]);

  const actions = computed(() => (layoutData.isMobile ? allActions.value.filter((item) => item.key === "search") : allActions.value));

  async function onCommand(command: string | number | object) {
    if (command === "zh-CN" || command === "zh-TW" || command === "en") {
      setLocale(command);
      return;
    }

    if (command === "profile") await router.push("/profile");
    if (command === "appearance") layoutData.isSettingOpen = true;
    if (command !== "logout") return;

    try {
      await ElMessageBox.confirm(t("退出后需要重新登录才能继续使用后台"), t("确认退出登录？"), {
        type: "warning",
        confirmButtonText: t("退出登录"),
        cancelButtonText: t("取消"),
      });
    } catch {
      return;
    }

    await userStore.logout();

    layoutData.tabs = [];
    layoutData.keepAlives.splice(0, layoutData.keepAlives.length);
    ElMessage.success(t("已退出登录"));
    await router.replace({ name: "login" }).catch(() => {});
  }
</script>

<template>
  <div class="header-right">
    <el-tooltip v-for="action in actions" :key="action.key" :content="action.tip" placement="bottom" :show-after="360">
      <button type="button" class="app-icon-btn" @click="action.run()">
        <my-icon :name="action.icon" :size="18" />
      </button>
    </el-tooltip>

    <span class="header-divider" aria-hidden="true" />

    <el-dropdown trigger="click" @command="onCommand">
      <button type="button" class="language-switch" :aria-label="languages[locale].label">
        {{ languages[locale].short }}
      </button>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item v-for="(language, code) in languages" :key="code" :command="code">{{ language.label }}</el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>

    <el-dropdown trigger="click" @command="onCommand">
      <button type="button" class="header-user">
        <el-avatar :src="userStore.avatarUrl" :size="24" class="header-avatar">{{ avatarText }}</el-avatar>
        <span class="header-user-name">{{ layoutData.userInfo.nickname }}</span>
        <my-icon name="ArrowDown" :size="12" color="var(--app-text-3)" />
      </button>

      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item command="profile">个人中心</el-dropdown-item>

          <el-dropdown-item command="appearance">{{ t("外观设置") }}</el-dropdown-item>
          <el-dropdown-item divided command="logout">{{ t("退出登录") }}</el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>
  </div>
</template>

<style lang="scss" scoped>
  .header-right {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 2px;
    margin-left: auto;
  }

  .header-divider {
    width: 1px;
    height: 16px;
    margin: 0 6px;
    background-color: color-mix(in srgb, var(--app-text-3) 22%, transparent);
  }

  .language-switch {
    height: 28px;
    padding: 0 8px;
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
    color: var(--app-text-2);
    font: inherit;
    font-size: 12px;
    cursor: pointer;
    transition:
      background-color var(--app-dur) var(--app-ease),
      border-color var(--app-dur) var(--app-ease);

    &:hover {
      border-color: color-mix(in srgb, var(--app-primary) 22%, transparent);
      background-color: color-mix(in srgb, var(--app-primary) 8%, transparent);
    }
  }

  .header-user {
    display: flex;
    align-items: center;
    gap: 7px;
    height: 30px;
    padding: 0 7px;
    border: 1px solid transparent;
    border-radius: 9px;
    background: transparent;
    cursor: pointer;
    transition:
      background-color var(--app-dur) var(--app-ease),
      border-color var(--app-dur) var(--app-ease);

    &:hover {
      border-color: color-mix(in srgb, var(--app-primary) 22%, transparent);
      background-color: color-mix(in srgb, var(--app-primary) 8%, transparent);
    }
  }

  .header-avatar {
    flex-shrink: 0;
    font-size: 12px;
    font-weight: 600;
    background-image: linear-gradient(135deg, var(--app-primary), color-mix(in srgb, var(--app-primary) 45%, #22d3ee));
  }

  .header-user-name {
    max-width: 92px;
    overflow: hidden;
    font-size: 13px;
    color: var(--app-text-2);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (max-width: 768px) {
    .header-user-name {
      display: none;
    }

    .header-divider {
      display: none;
    }
  }
</style>
