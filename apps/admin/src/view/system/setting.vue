<script setup lang="ts">
  import type { RouteMenuProps } from "@/utils/perms";

  defineProps<RouteMenuProps>();
</script>

<template>
  <div class="flex flex-col gap-[var(--app-gap)]">
    <section class="app-card p-5">
      <h2 class="m-0 text-[16px] font-semibold text-ink">基础配置</h2>
      <p class="mt-1 text-[12.5px] text-ink-3">表单区下一轮接入</p>
      <el-empty description="占位内容" :image-size="88" />
    </section>

    <section class="app-card p-5">
      <h2 class="m-0 text-[16px] font-semibold text-ink">安全策略</h2>
      <p class="mt-1 text-[12.5px] text-ink-3">占位区块</p>
      <el-empty description="占位内容" :image-size="88" />
    </section>
  </div>
</template>
