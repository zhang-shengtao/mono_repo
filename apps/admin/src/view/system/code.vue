<script setup lang="ts">
  import type { CodeItem } from "@atoms/shared";
  import type { TableInstance } from "element-plus";
  import { fetchCodeList, updateCode } from "@/api/code";
  import { formatTime } from "@/utils/date";
  import { usePerms } from "@/composables/usePerms";
  import { t } from "@/i18";
  defineOptions({ name: "systemCode" });

  const props = withDefaults(defineProps<{ toolbarTarget?: string }>(), { toolbarTarget: "" });
  const { has } = usePerms();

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

  const PAGE_SIZES = [20, 50, 100, 200];
  const scopeOptions = computed(() => [...new Set(codes.value.map((item) => item.scope))].sort((a, b) => a.localeCompare(b)));

  const columns = computed<TableColumn<CodeItem>[]>(() => [
    { label: t("权限码"), prop: "code", minWidth: 100 },
    { label: t("名称"), prop: "name", minWidth: 80 },
    {
      label: t("作用域"),
      slot: "scope",
      columnKey: "scope",
      filters: scopeOptions.value.map((value) => ({ text: value, value })),
      filterMethod: (value: string, row: CodeItem) => row.scope === value,
    },
    { label: t("备注"), prop: ({ row }) => row.description ?? t("未填写"), minWidth: 210 },
    { label: t("绑定菜单"), slot: "bind" },
    { label: t("更新时间"), prop: ({ row }) => formatTime(row.updated_at) },
    {
      label: t("状态"),
      slot: "status",
      columnKey: "status",
      filters: STATUS_OPTIONS.map((item) => ({ text: t(item.label), value: item.value })),
      filterMethod: (value: unknown, row: CodeItem) => (String(value) === "enabled" ? !row.is_disabled : row.is_disabled),
    },
    { label: t("操作"), slot: "action", align: "center" },
  ]);

  const loading = ref(false);
  const codes = ref<CodeItem[]>([]);
  const keyword = ref("");
  const scopeFilters = ref<string[]>([]);
  const statusFilters = ref<string[]>([]);
  const currentPage = ref(1);
  const pageSize = ref(20);
  const tableRef = useTemplateRef<TableInstance>("tableRef");
  const statusBusy = reactive(new Set<string>());

  const filteredRows = computed(() => {
    const kw = keyword.value.trim().toLowerCase();
    return codes.value.filter((item) => {
      if (kw && ![item.code, item.name, item.description ?? "", item.bind_menu_title ?? ""].some((value) => value.toLowerCase().includes(kw))) return false;
      if (scopeFilters.value.length > 0 && !scopeFilters.value.includes(item.scope)) return false;
      if (statusFilters.value.length > 0 && !statusFilters.value.some((status) => (status === "enabled" ? !item.is_disabled : item.is_disabled))) return false;
      return true;
    });
  });

  const pageRows = computed(() => {
    const start = (currentPage.value - 1) * pageSize.value;
    return filteredRows.value.slice(start, start + pageSize.value);
  });

  const hasFilter = computed(() => Boolean(keyword.value.trim() || scopeFilters.value.length || statusFilters.value.length));

  function resetFilters() {
    keyword.value = "";
    scopeFilters.value = [];
    statusFilters.value = [];
    currentPage.value = 1;
    tableRef.value?.clearFilter();
  }

  function handleFilterChange(filters: Record<string, string[]>) {
    scopeFilters.value = filters.scope ?? [];
    statusFilters.value = filters.status ?? [];
    currentPage.value = 1;
  }

  watch(keyword, () => {
    currentPage.value = 1;
  });

  watch(pageSize, () => {
    currentPage.value = 1;
  });

  watch(filteredRows, (value) => {
    const lastPage = Math.max(1, Math.ceil(value.length / pageSize.value));
    if (currentPage.value > lastPage) currentPage.value = lastPage;
  });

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
      const target = row.bind_menu_id !== null ? t("该权限码已绑定菜单「{title}」，", { title: row.bind_menu_title ?? row.bind_menu_id }) : "";
      try {
        await ElMessageBox.confirm(`${target}${t("禁用后持有该权限的账号将无法调用对应接口。确定禁用「{name}」吗？", { name: row.name })}`, t("禁用确认"), {
          type: "warning",
          confirmButtonText: t("禁用"),
          cancelButtonText: t("取消"),
        });
      } catch {
        return;
      }
    }

    statusBusy.add(row.code);
    try {
      const updated = await updateCode({ code: row.code, is_disabled: !enabled });
      Object.assign(row, updated);
      ElMessage.success(t(enabled ? "已启用" : "已禁用"));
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
      ElMessage.success(t(description ? "备注已保存" : "备注已清空"));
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

  function bindTitle(row: { bind_menu_id?: number | null; bind_menu_title?: string | null }) {
    if (row.bind_menu_id === null || row.bind_menu_id === undefined) return "";
    return t(String(row.bind_menu_title ?? t("菜单 {id}", { id: row.bind_menu_id })));
  }

  onMounted(() => {
    void loadList();
  });
</script>

<template>
  <div class="code-page">
    <teleport :to="props.toolbarTarget" :disabled="!props.toolbarTarget">
      <header class="code-toolbar">
        <el-input v-model="keyword" class="toolbar-search" clearable :placeholder="t('权限码 / 名称 / 备注')">
          <template #prefix><my-icon name="Search" :size="14" /></template>
        </el-input>
        <el-button v-if="hasFilter" text @click="resetFilters">{{ t("清空筛选") }}</el-button>
      </header>
    </teleport>

    <my-table ref="tableRef" v-loading="loading" :data="pageRows" :columns="columns" row-key="code" size="small" border @filter-change="handleFilterChange">
      <template #scope="{ row }">
        <el-tag v-if="row.scope" size="small" effect="plain" class="scope-tag">{{ row.scope }}</el-tag>
        <span v-else class="cell-muted">—</span>
      </template>

      <template #bind="{ row }">
        <el-tooltip v-if="bindTitle(row)" :content="t('已绑定菜单「{title}」', { title: bindTitle(row) })" placement="top" :show-after="400">
          <el-tag size="small" type="warning" effect="plain" class="bind-tag">{{ bindTitle(row) }}</el-tag>
        </el-tooltip>
        <span v-else class="cell-muted">{{ t("未绑定") }}</span>
      </template>

      <template #status="{ row }">
        <span class="status-cell">
          <el-switch
            v-if="has('system:code:put')"
            :model-value="!row.is_disabled"
            size="small"
            :loading="statusBusy.has(row.code)"
            :disabled="statusBusy.has(row.code)"
            @change="(value) => toggleStatus(row, Boolean(value))"
          />
          <span class="status-text" :class="{ 'is-off': row.is_disabled }">{{ t(row.is_disabled ? "已禁用" : "启用中") }}</span>
        </span>
      </template>
      <template #action="{ row }">
        <el-button v-if="has('system:code:put')" link type="primary" size="small" @click="openRemark(row)">{{ t("修改备注") }}</el-button>
      </template>

      <template #empty>
        <el-empty :description="codes.length > 0 ? t('没有匹配的权限码，试试换个关键词或清空筛选') : t('暂无权限码，请先执行 pnpm db:seed:permissions')" :image-size="80">
          <el-button v-if="hasFilter" size="small" @click="resetFilters">{{ t("清空筛选") }}</el-button>
        </el-empty>
      </template>
    </my-table>

    <div class="code-pagination">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :page-sizes="PAGE_SIZES"
        :total="filteredRows.length"
        layout="total, sizes, prev, pager, next, jumper"
        background
      />
    </div>

    <el-dialog v-model="remarkVisible" :title="t('修改备注')" width="520px" top="12vh" draggable :close-on-click-modal="false" append-to-body @closed="handleRemarkClosed">
      <div v-if="remarkRow" class="remark-head">
        <code class="code-text">{{ remarkRow.code }}</code>
        <span class="remark-name">{{ remarkRow.name }}</span>
        <el-tag size="small" effect="plain">{{ remarkRow.scope }}</el-tag>
      </div>

      <el-input v-model="remarkText" type="textarea" :rows="4" maxlength="255" show-word-limit resize="none" :placeholder="t('这条权限码的用途、影响范围、注意事项…')" />

      <p class="remark-tip">{{ t("备注只做说明，不参与权限校验；是否放行取决于列表里的启用开关。") }}</p>

      <template #footer>
        <el-button @click="remarkVisible = false">{{ t("取消") }}</el-button>
        <el-button v-if="has('system:code:put')" type="primary" :loading="remarkSaving" @click="saveRemark">{{ t("保存") }}</el-button>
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

  .code-pagination {
    display: flex;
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
