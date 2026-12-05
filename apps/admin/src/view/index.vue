<script setup lang="ts">
  import { computed } from "vue";
  import en from "element-plus/es/locale/lang/en";
  import zhCn from "element-plus/es/locale/lang/zh-cn";
  import zhTw from "element-plus/es/locale/lang/zh-tw";
  import { locale } from "@/i18";

  const elementLocale = computed(() => {
    if (locale.value === "en") return en;
    return locale.value === "zh-TW" ? zhTw : zhCn;
  });

  const message = {
    max: 2,
  };
</script>

<template>
  <el-config-provider :locale="elementLocale" :message="message">
    <router-view />
  </el-config-provider>
</template>
