<script setup lang="ts">
  import { defineAsyncComponent, ref } from "vue";
  import { usePerms } from "@/composables/usePerms";
  import { t } from "@/i18";

  defineOptions({ name: "systemPermissions" });

  const { has } = usePerms();

  type TabName = "roles" | "menu" | "code";

  const initialTab: TabName = has("system:role:get") ? "roles" : has("system:menu:get") ? "menu" : "code";
  const activeTab = ref<TabName>(initialTab);
  const loadedTabs = ref(new Set<TabName>([initialTab]));
  const RolesPage = defineAsyncComponent(() => import("./components/permissions/roles.vue"));
  const MenuPage = defineAsyncComponent(() => import("./components/permissions/menu.vue"));
  const CodePage = defineAsyncComponent(() => import("./components/permissions/code.vue"));

  function selectTab(tab: TabName) {
    activeTab.value = tab;
    loadedTabs.value.add(tab);
  }
</script>

<template>
  <div class="permissions-page">
    <div class="permissions-header">
      <div class="permissions-tab-list" role="tablist" :aria-label="t('权限管理分类')">
        <button
          v-if="has('system:role:get')"
          class="permissions-tab"
          :class="{ 'is-active': activeTab === 'roles' }"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'roles'"
          @click="selectTab('roles')"
        >
          {{ t("角色管理") }}
        </button>
        <button
          v-if="has('system:menu:get')"
          class="permissions-tab"
          :class="{ 'is-active': activeTab === 'menu' }"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'menu'"
          @click="selectTab('menu')"
        >
          {{ t("菜单管理") }}
        </button>
        <button
          v-if="has('system:code:get')"
          class="permissions-tab"
          :class="{ 'is-active': activeTab === 'code' }"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'code'"
          @click="selectTab('code')"
        >
          {{ t("权限码管理") }}
        </button>
      </div>
      <div class="permissions-toolbar">
        <div v-show="activeTab === 'roles'" id="permission-role-toolbar" class="permissions-toolbar-slot"></div>
        <div v-show="activeTab === 'menu'" id="permission-menu-toolbar" class="permissions-toolbar-slot"></div>
        <div v-show="activeTab === 'code'" id="permission-code-toolbar" class="permissions-toolbar-slot"></div>
      </div>
    </div>

    <el-empty v-if="!has('system:role:get') && !has('system:menu:get') && !has('system:code:get')" :description="t('没有可访问的权限管理模块')" :image-size="80" />

    <div v-if="loadedTabs.has('roles') && has('system:role:get')" v-show="activeTab === 'roles'" class="permissions-panel" role="tabpanel">
      <RolesPage toolbar-target="#permission-role-toolbar" />
    </div>
    <div v-if="loadedTabs.has('menu') && has('system:menu:get')" v-show="activeTab === 'menu'" class="permissions-panel" role="tabpanel">
      <MenuPage toolbar-target="#permission-menu-toolbar" />
    </div>
    <div v-if="loadedTabs.has('code') && has('system:code:get')" v-show="activeTab === 'code'" class="permissions-panel" role="tabpanel">
      <CodePage toolbar-target="#permission-code-toolbar" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
  .permissions-page {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .permissions-header {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 20px;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid var(--app-glass-border);
  }

  .permissions-tab-list {
    display: flex;
    flex: 0 0 auto;
    gap: 20px;
    align-items: center;
  }

  .permissions-tab {
    position: relative;
    padding: 10px 2px;
    font: inherit;
    font-size: 13px;
    color: var(--app-text-3);
    cursor: pointer;
    background: transparent;
    border: 0;
    transition: color var(--app-dur) var(--app-ease);

    &::after {
      position: absolute;
      right: 0;
      bottom: -1px;
      left: 0;
      height: 2px;
      content: "";
      background: var(--app-primary);
      border-radius: 2px 2px 0 0;
      opacity: 0;
      transition: opacity var(--app-dur) var(--app-ease);
    }

    &:hover,
    &.is-active {
      color: var(--app-primary);
    }

    &.is-active {
      font-weight: 500;

      &::after {
        opacity: 1;
      }
    }
  }

  .permissions-toolbar {
    display: flex;
    flex: 1 1 520px;
    align-items: center;
    min-width: 0;
  }

  .permissions-toolbar-slot {
    display: flex;
    flex: 1;
    min-width: 0;
    justify-content: flex-end;
  }

  .permissions-panel {
    min-width: 0;
  }
</style>
