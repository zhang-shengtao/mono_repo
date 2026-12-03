<script setup lang="ts">
  defineOptions({ name: "MenuItem" });
  import type { AppMenuNode } from "@/router/dynamic";
  import AppLink from "./AppLink.vue";
  import { t } from "@/i18";

  withDefaults(defineProps<{ item: AppMenuNode }>(), {});
</script>

<template>
  <el-sub-menu :index="item.path" v-if="item.children && item.children.length">
    <template #title>
      <my-icon v-if="item.meta?.icon" :name="item.meta.icon" />
      <span>{{ t(String((item.meta && item.meta.title) || "默认")) }}</span>
    </template>
    <menu-item v-for="items in item.children" :key="items.path" :item="items" />
  </el-sub-menu>

  <app-link v-else :path="item.path" :target="item.meta?.target || false">
    <el-menu-item :index="item.path">
      <my-icon v-if="item.meta && item.meta.icon" :name="item.meta.icon" />
      <template #title> {{ t(String((item.meta && item.meta.title) || "默认")) }}</template>
    </el-menu-item>
  </app-link>
</template>
