<script setup lang="ts">
  import type { CodeItem } from "@repo/shared";
  import { fetchCodeList, updateCode } from "@/api/code";
  import type { RouteMenuProps } from "@/utils/perms";
  defineOptions({ name: "systemCode" });

  defineProps<RouteMenuProps>();

  type BaseColumn = InstanceType<GlobalComponents["MyTable"]>["$props"]["columns"][number];
  type TableColumn<Row> = Omit<BaseColumn, "children" | "prop" | "formatter"> & {
    children?: TableColumn<Row>[];
    prop?: string | ((scope: { row: Row; column: any; $index: number }) => unknown);
    formatter?: (scope: { row: Row; column: any; $index: number }) => unknown;
  };

  type StatusFilter = "" | "enabled" | "disabled";

  const STATUS_OPTIONS: { value: Exclude<StatusFilter, "">; label: string }[] = [
    { value: "enabled", label: "启用中" },
    { value: "disabled", label: "已禁用" },
  ];

  const scopeOptions = computed(() => [...new Set(codes.value.map((item) => item.scope))].sort((a, b) => a.localeCompare(b)));

  const columns = computed<TableColumn<CodeItem>[]>(() => [
    { label: "权限码", slot: "code", width: 220 },
    { label: "名称", slot: "name", minWidth: 120 },
    {
      label: "作用域",
      slot: "scope",
      width: 112,
      filters: scopeOptions.value.map((value) => ({ text: value, value })),
      filterMethod: (value: string, row: CodeItem) => row.scope === value,
    },
    { label: "备注", slot: "description", minWidth: 210 },
    { label: "绑定菜单", slot: "bind", minWidth: 140 },
    { label: "更新时间", slot: "updated", width: 132 },
    {
      label: "状态",
      slot: "status",
      width: 118,
      filters: STATUS_OPTIONS.map((item) => ({ text: item.label, value: item.value })),
      filterMethod: (value: unknown, row: CodeItem) => (String(value) === "enabled" ? !row.is_disabled : row.is_disabled),
    },
    { label: "操作", slot: "action", width: 96 },
  ]);

  const loading = ref(false);
  const codes = ref<CodeItem[]>([]);
  const keyword = ref("");
  const statusBusy = reactive(new Set<string>());

  const rows = computed(() => {
    const kw = keyword.value.trim().toLowerCase();
    return codes.value.filter((item) => {
      if (!kw) return true;
      return [item.code, item.name, item.description ?? "", item.bind_menu_title ?? ""].some((value) => value.toLowerCase().includes(kw));
    });
  });

  const hasFilter = computed(() => Boolean(keyword.value.trim()));

  function resetFilters() {
    keyword.value = "";
  }

  async function loadList() {
    loading.value = true;
    try {
      codes.value = (await fetchCodeList()).list;
    } catch {
      // 请求层已统一提示
    } finally {
      loading.value = false;
    }
  }

  async function toggleStatus(row: CodeItem, enabled: boolean) {
    if (statusBusy.has(row.code)) return;

    if (!enabled) {
      const target = row.bind_menu_id !== null ? `该权限码已绑定菜单「${row.bind_menu_title ?? row.bind_menu_id}」，` : "";
      try {
        await ElMessageBox.confirm(`${target}禁用后持有该权限的账号将无法调用对应接口。确定禁用「${row.name}」吗？`, "禁用确认", {
          type: "warning",
          confirmButtonText: "禁用",
          cancelButtonText: "取消",
        });
      } catch {
        return;
      }
    }

    statusBusy.add(row.code);
    try {
      const updated = await updateCode({ code: row.code, is_disabled: !enabled });
      Object.assign(row, updated);
      ElMessage.success(enabled ? "已启用" : "已禁用");
    } catch {
      // 请求层已统一提示，开关保持原状态
    } finally {
      statusBusy.delete(row.code);
    }
  }

  const remarkVisible = ref(false);
  const remarkSaving = ref(false);
  const remarkRow = ref<CodeItem | null>(null);
  const remarkText = ref("");

  function openRemark(row: CodeItem) {
    remarkRow.value = row;
    remarkText.value = row.description ?? "";
    remarkVisible.value = true;
  }

  async function saveRemark() {
    if (!remarkRow.value) return;

    remarkSaving.value = true;
    try {
      const description = remarkText.value.trim();
      const updated = await updateCode({ code: remarkRow.value.code, description: description || null });
      Object.assign(remarkRow.value, updated);
      ElMessage.success(description ? "备注已保存" : "备注已清空");
      remarkVisible.value = false;
    } catch {
      // 请求层已统一提示，弹窗保持打开方便修改
    } finally {
      remarkSaving.value = false;
    }
  }

  function handleRemarkClosed() {
    remarkRow.value = null;
    remarkText.value = "";
  }

  const { copy, isSupported: copySupported } = useClipboard({ legacy: true });

  async function copyCode(row: CodeItem) {
    if (!row.code) return;
    if (!copySupported.value) {
      ElMessage.warning("当前浏览器不支持自动复制，请手动选中复制");
      return;
    }
    try {
      await copy(row.code);
      ElMessage.success(`已复制 ${row.code}`);
    } catch {
      ElMessage.error("复制失败，请手动选中复制");
    }
  }

  function formatTime(value?: string | null) {
    if (!value) return "—";
    return String(value).replace("T", " ").slice(0, 16);
  }

  function bindTitle(row: { bind_menu_id?: number | null; bind_menu_title?: string | null }) {
    if (row.bind_menu_id === null || row.bind_menu_id === undefined) return "";
    return row.bind_menu_title ?? `菜单 ${row.bind_menu_id}`;
  }

  onMounted(() => {
    void loadList();
  });
</script>

<template>
  <div class="code-page">
    <header class="code-toolbar">
      <el-input v-model="keyword" class="toolbar-search" clearable placeholder="权限码 / 名称 / 备注">
        <template #prefix><my-icon name="Search" :size="14" /></template>
      </el-input>
      <el-button v-if="hasFilter" text @click="resetFilters">清空筛选</el-button>
      <el-button :loading="loading" @click="loadList">
        <my-icon name="Refresh" :size="14" class="btn-icon" />
        刷新
      </el-button>
    </header>

    <my-table v-loading="loading" :data="rows" :columns="columns" row-key="code" size="small" border>
      <template #code="{ row }">
        <el-tooltip v-if="row.code" content="点击复制权限码" placement="top" :show-after="400">
          <code class="code-text code-text--copy" @click="copyCode(row)">{{ row.code }}</code>
        </el-tooltip>
      </template>

      <template #name="{ row }">
        <span class="cell-text ellipsis">{{ row.name }}</span>
      </template>

      <template #scope="{ row }">
        <el-tag v-if="row.scope" size="small" effect="plain" class="scope-tag">{{ row.scope }}</el-tag>
        <span v-else class="cell-muted">—</span>
      </template>

      <template #description="{ row }">
        <el-tooltip v-if="row.description" :content="row.description" placement="top" :show-after="400">
          <span class="cell-text ellipsis">{{ row.description }}</span>
        </el-tooltip>
        <span v-else class="cell-muted">未填写</span>
      </template>

      <template #bind="{ row }">
        <el-tooltip v-if="bindTitle(row)" :content="`已绑定菜单「${bindTitle(row)}」`" placement="top" :show-after="400">
          <el-tag size="small" type="warning" effect="plain" class="bind-tag">{{ bindTitle(row) }}</el-tag>
        </el-tooltip>
        <span v-else class="cell-muted">未绑定</span>
      </template>

      <template #status="{ row }">
        <span class="status-cell">
          <el-switch :model-value="!row.is_disabled" size="small" :loading="statusBusy.has(row.code)" :disabled="statusBusy.has(row.code)" @change="(value) => toggleStatus(row, Boolean(value))" />
          <span class="status-text" :class="{ 'is-off': row.is_disabled }">{{ row.is_disabled ? "已禁用" : "启用中" }}</span>
        </span>
      </template>

      <template #updated="{ row }">
        <span class="time-text">{{ formatTime(row.updated_at) }}</span>
      </template>

      <template #action="{ row }">
        <el-button link type="primary" size="small" @click="openRemark(row)">修改备注</el-button>
      </template>

      <template #empty>
        <el-empty :description="codes.length > 0 ? '没有匹配的权限码，试试换个关键词或清空筛选' : '暂无权限码，请先执行 pnpm db:seed:permissions'" :image-size="80">
          <el-button v-if="hasFilter" size="small" @click="resetFilters">清空筛选</el-button>
        </el-empty>
      </template>
    </my-table>

    <el-dialog v-model="remarkVisible" title="修改备注" width="520px" top="12vh" draggable :close-on-click-modal="false" append-to-body @closed="handleRemarkClosed">
      <div v-if="remarkRow" class="remark-head">
        <code class="code-text">{{ remarkRow.code }}</code>
        <span class="remark-name">{{ remarkRow.name }}</span>
        <el-tag size="small" effect="plain">{{ remarkRow.scope }}</el-tag>
      </div>

      <el-input v-model="remarkText" type="textarea" :rows="4" maxlength="255" show-word-limit resize="none" placeholder="这条权限码的用途、影响范围、注意事项…" />

      <p class="remark-tip">备注只做说明，不参与权限校验；是否放行取决于列表里的启用开关。</p>

      <template #footer>
        <el-button @click="remarkVisible = false">取消</el-button>
        <el-button type="primary" :loading="remarkSaving" @click="saveRemark">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
  .code-page {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .code-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: flex-end;
  }

  .toolbar-search {
    width: 214px;
  }

  .header-filter {
    width: 100%;
  }

  .btn-icon {
    margin-right: 4px;
    vertical-align: -2px;
  }

  .code-text {
    display: inline-block;
    max-width: 100%;
    padding: 1px 6px;
    overflow: hidden;
    font-family: ui-monospace, sfmono-regular, menlo, monospace;
    font-size: 12px;
    color: var(--app-primary);
    text-overflow: ellipsis;
    white-space: nowrap;
    background-color: color-mix(in srgb, var(--app-primary) 10%, transparent);
    border-radius: 5px;
  }

  .code-text--copy {
    cursor: copy;
    transition:
      background-color var(--app-dur) var(--app-ease),
      box-shadow var(--app-dur) var(--app-ease);

    &:hover {
      background-color: color-mix(in srgb, var(--app-primary) 18%, transparent);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--app-primary) 32%, transparent);
    }
  }

  .cell-text {
    display: block;
    overflow: hidden;
    font-size: 12.5px;
    color: var(--app-text-2);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .cell-muted {
    font-size: 12px;
    color: var(--app-text-3);
  }

  .ellipsis {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .scope-tag {
    font-family: ui-monospace, sfmono-regular, menlo, monospace;
    font-size: 11.5px;
  }

  .bind-tag {
    max-width: 100%;
    font-weight: 400;

    :deep(.el-tag__content) {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .status-cell {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    justify-content: center;
  }

  .status-text {
    font-size: 12px;
    color: var(--app-success);

    &.is-off {
      color: var(--app-danger);
    }
  }

  .time-text {
    font-size: 12px;
    color: var(--app-text-3);
    font-variant-numeric: tabular-nums;
  }

  .remark-head {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    margin-bottom: 12px;
  }

  .remark-name {
    font-size: 13px;
    font-weight: 500;
    color: var(--app-text);
  }

  .remark-tip {
    margin: 10px 0 0;
    font-size: 12px;
    line-height: 1.6;
    color: var(--app-text-3);
  }
</style>
