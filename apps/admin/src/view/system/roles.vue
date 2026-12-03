<script setup lang="ts">
  import type { MenuNode, RoleItem, RoleMenuScope } from "@atoms/shared";
  import type { FormInstance, FormRules } from "element-plus";
  import { createRole, deleteRole, fetchRoleList, fetchRoleMenuScope, updateRole } from "@/api/role";
  import { formatTime } from "@/utils/date";
  import { usePerms } from "@/composables/usePerms";
  import { t } from "@/i18";

  defineOptions({ name: "systemRoles" });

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

  const columns = computed<TableColumn<RoleItem>[]>(() => [
    { label: t("角色名称"), slot: "name" },
    { label: t("描述"), prop: ({ row }) => row.roles_description || t("未填写"), minWidth: 230, showOverflowTooltip: true },
    { label: t("菜单"), slot: "menus", width: 96, align: "center" },
    { label: t("已分配"), prop: "user_count", width: 96, align: "center" },
    { label: t("状态"), slot: "status", header: "statusHeader", width: 118 },
    { label: t("归属人"), prop: ({ row }) => ownerName(row), width: 130, showOverflowTooltip: true },
    { label: t("更新时间"), prop: ({ row }) => formatTime(row.updated_at), width: 140 },
    { label: t("操作"), slot: "action", width: 110, fixed: "right" },
  ]);

  const loading = ref(false);
  const roles = ref<RoleItem[]>([]);
  const keyword = ref("");
  const statusFilter = ref<StatusFilter>("");
  const statusBusy = reactive(new Set<number>());

  const rows = computed(() => {
    const kw = keyword.value.trim().toLowerCase();
    return roles.value.filter((item) => {
      if (statusFilter.value === "enabled" && item.is_disabled) return false;
      if (statusFilter.value === "disabled" && !item.is_disabled) return false;
      if (!kw) return true;
      return [item.roles_name, item.roles_description ?? "", item.created_by_name ?? ""].some((value) => value.toLowerCase().includes(kw));
    });
  });

  const hasFilter = computed(() => Boolean(keyword.value.trim() || statusFilter.value));

  function resetFilters() {
    keyword.value = "";
    statusFilter.value = "";
  }

  async function loadList() {
    loading.value = true;
    try {
      roles.value = (await fetchRoleList()).list;
    } catch {
      // 请求层已统一提示
    } finally {
      loading.value = false;
    }
  }

  async function toggleStatus(row: RoleItem, enabled: boolean) {
    if (statusBusy.has(row.roles_id)) return;

    if (!enabled && row.user_count > 0) {
      try {
        await ElMessageBox.confirm(t("该角色已分配给 {count} 个账号，禁用后他们将立刻失去这组菜单权限。确定禁用「{name}」吗？", { count: row.user_count, name: row.roles_name }), t("禁用确认"), {
          type: "warning",
          confirmButtonText: t("禁用"),
          cancelButtonText: t("取消"),
        });
      } catch {
        return;
      }
    }

    statusBusy.add(row.roles_id);
    try {
      const updated = await updateRole({
        roles_id: row.roles_id,
        roles_name: row.roles_name,
        roles_description: row.roles_description,
        is_disabled: !enabled,
        menus_id: row.menus_id,
      });
      Object.assign(row, updated);
      ElMessage.success(t(enabled ? "已启用" : "已禁用"));
    } catch {
      // 请求层已统一提示，开关保持原状态
    } finally {
      statusBusy.delete(row.roles_id);
    }
  }

  async function removeRole(row: RoleItem) {
    const impact = row.user_count > 0 ? t("该角色已分配给 {count} 个账号，删除后他们的这组菜单权限会一并收回。", { count: row.user_count }) : "";
    try {
      await ElMessageBox.confirm(`${impact}${t("确定删除「{name}」吗？此操作不可撤销。", { name: row.roles_name })}`, t("删除确认"), {
        type: "warning",
        confirmButtonText: t("删除"),
        cancelButtonText: t("取消"),
      });
    } catch {
      return;
    }

    try {
      await deleteRole(row.roles_id);
      ElMessage.success(t("已删除"));
      await loadList();
    } catch {
      // 请求层已统一提示
    }
  }

  const menuScope = ref<RoleMenuScope | null>(null);
  const menuTree = ref<MenuNode[]>([]);
  const menuLoading = ref(false);

  const checkedMenus = ref<number[]>([]);

  const menuParent = new Map<number, number>();

  const menuChildren = new Map<number, number[]>();

  const assignableSet = computed(() => new Set(menuScope.value?.assignable ?? []));

  const canAssignMenus = computed(() => menuScope.value?.can_transmit ?? false);

  const emptyMenuTip = computed(() => (canAssignMenus.value ? t("没有可分配的菜单，先去菜单管理里建") : t("你手上没有可下放的菜单，请让上级先下放给你")));
  const checkedCount = computed(() => checkedMenus.value.length);

  async function loadMenuScope() {
    menuLoading.value = true;
    try {
      const result = await fetchRoleMenuScope();
      menuScope.value = result;
      menuTree.value = result.list;
      menuParent.clear();
      menuChildren.clear();
      indexTree(result.list, 0);
    } catch {
      menuScope.value = null;
      menuTree.value = [];
    } finally {
      menuLoading.value = false;
    }
  }

  function indexTree(nodes: MenuNode[], parentId: number) {
    for (const node of nodes) {
      menuParent.set(node.menus_id, parentId);
      menuChildren.set(
        node.menus_id,
        (node.children ?? []).map((child) => child.menus_id),
      );
      if (node.children?.length) indexTree(node.children, node.menus_id);
    }
  }

  function descendantIds(menus_id: number) {
    const result: number[] = [];
    const walk = (id: number) => {
      for (const child of menuChildren.get(id) ?? []) {
        result.push(child);
        walk(child);
      }
    };
    walk(menus_id);
    return result;
  }

  function ancestorIds(menus_id: number) {
    const result: number[] = [];
    let cursor = menuParent.get(menus_id) ?? 0;
    while (cursor) {
      result.push(cursor);
      cursor = menuParent.get(cursor) ?? 0;
    }
    return result;
  }

  function isAssignable(menus_id?: number) {
    return menus_id !== undefined && assignableSet.value.has(menus_id);
  }

  function isChecked(menus_id?: number) {
    return menus_id !== undefined && checkedMenus.value.includes(menus_id);
  }

  function canToggle(menus_id?: number) {
    return isAssignable(menus_id) || isChecked(menus_id);
  }

  function applyChecked(ids: number[]) {
    const next = new Set(checkedMenus.value);
    for (const id of ids) {
      if (assignableSet.value.has(id) || next.has(id)) next.add(id);
    }
    checkedMenus.value = [...next].sort((a, b) => a - b);
  }

  function toggleChecked(menus_id: number, value: boolean) {
    if (value) {
      applyChecked([menus_id, ...descendantIds(menus_id), ...ancestorIds(menus_id)]);
      return;
    }

    const removed = new Set([menus_id, ...descendantIds(menus_id)]);
    for (const ancestor of ancestorIds(menus_id)) {
      const rest = descendantIds(ancestor).some((id) => !removed.has(id) && checkedMenus.value.includes(id));
      if (rest) break;
      removed.add(ancestor);
    }

    checkedMenus.value = checkedMenus.value.filter((id) => !removed.has(id));
  }

  function checkAllMenus() {
    const assignable = [...assignableSet.value].sort((a, b) => a - b);

    checkedMenus.value = [...new Set([...checkedMenus.value, ...assignable])].sort((a, b) => a - b);
  }

  function clearMenus() {
    checkedMenus.value = [];
  }

  function withAncestors(ids: number[]) {
    const result = new Set(ids);
    for (const id of ids) {
      let cursor = menuParent.get(id);
      while (cursor) {
        if (assignableSet.value.has(cursor)) result.add(cursor);
        cursor = menuParent.get(cursor);
      }
    }
    return [...result].sort((a, b) => a - b);
  }

  function menuTitle(row?: Partial<MenuNode>) {
    return t(String(row?.meta?.title || "未命名菜单"));
  }

  const MENU_TYPE_LABEL = { directory: "目录", page: "页面", button: "按钮" } as const;

  function menuTypeLabel(type?: MenuNode["type"]) {
    return type ? MENU_TYPE_LABEL[type] : "—";
  }

  function menuTypeTag(type?: MenuNode["type"]) {
    return type === "page" ? "success" : type === "button" ? "warning" : "info";
  }

  function emptyForm() {
    return {
      roles_id: null as number | null,
      roles_name: "",
      roles_description: "",
      is_disabled: false,
    };
  }

  type RoleForm = ReturnType<typeof emptyForm>;

  const form = reactive<RoleForm>(emptyForm());
  const formRef = useTemplateRef<FormInstance>("formRef");
  const dialogVisible = ref(false);
  const dialogTitle = ref("");
  const submitting = ref(false);

  const rules = computed<FormRules>(() => ({
    roles_name: [
      { required: true, message: t("请输入角色名称"), trigger: "blur" },
      { max: 30, message: t("角色名称最多 30 个字符"), trigger: "blur" },
    ],
  }));

  function resetForm() {
    formRef.value?.clearValidate();
    Object.assign(form, emptyForm());
    clearMenus();
  }

  async function openDialog(role: RoleItem | null) {
    resetForm();
    if (role) {
      Object.assign(form, {
        roles_id: role.roles_id,
        roles_name: role.roles_name,
        roles_description: role.roles_description ?? "",
        is_disabled: role.is_disabled,
      });
      dialogTitle.value = t("编辑角色 · {name}", { name: role.roles_name });
    } else {
      dialogTitle.value = t("新增角色");
    }

    dialogVisible.value = true;
    await loadMenuScope();

    checkedMenus.value = [...(role?.menus_id ?? [])];
  }

  async function submit() {
    const valid = await formRef.value?.validate().catch(() => false);
    if (!valid) return;

    const body = {
      roles_name: form.roles_name.trim(),
      roles_description: form.roles_description.trim() || null,
      is_disabled: form.is_disabled,
      menus_id: withAncestors(checkedMenus.value),
    };

    submitting.value = true;
    try {
      if (form.roles_id) await updateRole({ ...body, roles_id: form.roles_id });
      else await createRole(body);
      ElMessage.success(t(form.roles_id ? "已保存" : "已创建"));
      dialogVisible.value = false;
      await loadList();
    } catch {
      // 请求层已统一提示，弹窗保持打开方便修改
    } finally {
      submitting.value = false;
    }
  }

  function menuCount(row?: Partial<RoleItem>) {
    return row?.menus_id?.length ?? 0;
  }

  function ownerName(row?: Partial<RoleItem>) {
    if (!row?.created_by) return "—";
    return row.created_by_name ?? t("用户 {id}", { id: row.created_by });
  }

  onMounted(() => {
    void loadList();
  });
</script>

<template>
  <div class="role-page">
    <teleport :to="props.toolbarTarget" :disabled="!props.toolbarTarget">
      <header class="role-toolbar">
        <el-input v-model="keyword" class="toolbar-search" clearable :placeholder="t('角色名称 / 描述 / 归属人')">
          <template #prefix><my-icon name="Search" :size="14" /></template>
        </el-input>

        <el-button v-if="hasFilter" text @click="resetFilters">{{ t("清空筛选") }}</el-button>

        <el-button v-if="has('system:role:add')" type="primary" @click="openDialog(null)">
          <my-icon name="Plus" :size="14" class="btn-icon" />
          {{ t("新增角色") }}
        </el-button>
      </header>
    </teleport>

    <my-table v-loading="loading" :data="rows" :columns="columns" row-key="roles_id" size="small" border>
      <template #name="{ row }">
        <span class="role-name">
          <span class="cell-strong ellipsis">{{ row.roles_name }}</span>
          <el-tag v-if="row.is_disabled" size="small" type="info" effect="plain">{{ t("已禁用") }}</el-tag>
        </span>
      </template>

      <template #menus="{ row }">
        <el-tooltip :content="t('角色包含 {count} 个菜单', { count: menuCount(row) })" placement="top" :show-after="400">
          <span class="count-text">{{ menuCount(row) }}</span>
        </el-tooltip>
      </template>

      <template #status="{ row }">
        <span class="status-cell">
          <el-switch
            v-if="has('system:role:put')"
            :model-value="!row.is_disabled"
            size="small"
            :loading="statusBusy.has(row.roles_id)"
            :disabled="statusBusy.has(row.roles_id)"
            @change="(value) => toggleStatus(row, Boolean(value))"
          />
          <span class="status-text" :class="{ 'is-off': row.is_disabled }">{{ t(row.is_disabled ? "已禁用" : "启用中") }}</span>
        </span>
      </template>

      <template #statusHeader>
        <el-select v-model="statusFilter" class="header-filter" clearable size="small" :placeholder="t('状态')">
          <el-option v-for="item in STATUS_OPTIONS" :key="item.value" :label="t(item.label)" :value="item.value" />
        </el-select>
      </template>

      <template #action="{ row }">
        <span class="action-cell">
          <el-button v-if="has('system:role:put')" link type="primary" size="small" @click="openDialog(row)">{{ t("编辑") }}</el-button>
          <el-button v-if="has('system:role:delete')" link type="danger" size="small" @click="removeRole(row)">{{ t("删除") }}</el-button>
        </span>
      </template>

      <template #empty>
        <el-empty :description="roles.length > 0 ? t('没有匹配的角色，试试换个关键词或清空筛选') : t('还没有角色，先建一个再分配给下级账号')" :image-size="80">
          <el-button v-if="hasFilter" size="small" @click="resetFilters">{{ t("清空筛选") }}</el-button>
        </el-empty>
      </template>
    </my-table>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="780px" top="8vh" draggable :close-on-click-modal="false" append-to-body @closed="resetForm">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="88px" class="role-form">
        <el-form-item :label="t('角色名称')" prop="roles_name">
          <el-input v-model="form.roles_name" maxlength="30" show-word-limit :placeholder="t('如 运营、财务审核')" />
        </el-form-item>

        <el-form-item :label="t('描述')" prop="roles_description">
          <el-input v-model="form.roles_description" type="textarea" :rows="2" maxlength="255" show-word-limit resize="none" :placeholder="t('这个角色是干什么的、给谁用')" />
        </el-form-item>

        <el-form-item :label="t('状态')">
          <span class="inline-field">
            <el-switch
              v-if="form.roles_id ? has('system:role:put') : has('system:role:add')"
              :model-value="!form.is_disabled"
              :active-text="t('启用')"
              :inactive-text="t('禁用')"
              inline-prompt
              @change="(value) => (form.is_disabled = !value)"
            />
            <span class="form-tip">{{ t("禁用后持有该角色的账号会立刻失去这组菜单权限") }}</span>
          </span>
        </el-form-item>

        <el-form-item :label="t('菜单权限')">
          <div v-loading="menuLoading" class="menu-panel">
            <div class="menu-tools">
              <span class="menu-count">
                {{ t("已选") }}
                <b>{{ checkedCount }}</b>
                {{ t("项") }}
              </span>
              <span class="menu-actions">
                <el-button link type="primary" size="small" @click="checkAllMenus">{{ t("全选") }}</el-button>
                <el-button link size="small" :disabled="checkedCount === 0" @click="clearMenus">{{ t("清空") }}</el-button>
              </span>
            </div>

            <el-table :data="menuTree" row-key="menus_id" :tree-props="{ children: 'children' }" default-expand-all max-height="300" size="small" border class="menu-table">
              <el-table-column :label="t('菜单名称')" min-width="240">
                <template #default="{ row }">
                  <span class="menu-node">
                    <span class="menu-name">{{ menuTitle(row) }}</span>
                    <el-tag v-if="row?.is_disabled" size="small" type="info" effect="plain">{{ t("已禁用") }}</el-tag>
                  </span>
                </template>
              </el-table-column>

              <el-table-column :label="t('类型')" width="80" align="center">
                <template #default="{ row }">
                  <el-tag size="small" :type="menuTypeTag(row?.type)" effect="light">{{ menuTypeLabel(row?.type) }}</el-tag>
                </template>
              </el-table-column>

              <el-table-column :label="t('分配')" width="70" align="center">
                <template #default="{ row }">
                  <el-checkbox :model-value="isChecked(row?.menus_id)" :disabled="!canToggle(row?.menus_id)" @change="(value) => toggleChecked(row.menus_id, Boolean(value))" />
                </template>
              </el-table-column>
            </el-table>

            <el-empty v-if="!menuLoading && menuTree.length === 0" :description="emptyMenuTip" :image-size="64" />
          </div>
          <p class="form-tip tree-tip">{{ t("勾父级会连同子级一起勾上，只勾子级会自动补上上级。菜单是否可以继续分配，由用户权限中的可下放设置决定。") }}</p>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">{{ t("取消") }}</el-button>
        <el-button v-if="form.roles_id ? has('system:role:put') : has('system:role:add')" type="primary" :loading="submitting" @click="submit">{{ t("确定") }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
  .role-page {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .role-head {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    align-items: flex-end;
    justify-content: space-between;
  }

  .role-title {
    margin: 0;
    font-size: 22px;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: var(--app-text);
  }

  .role-desc {
    max-width: 680px;
    margin: 4px 0 0;
    font-size: 12.5px;
    line-height: 1.6;
    color: var(--app-text-3);
  }

  .role-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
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

  .role-name {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    max-width: 100%;
  }

  .cell-strong {
    font-size: 13px;
    font-weight: 500;
    color: var(--app-text);
  }

  .ellipsis {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .count-text {
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    color: var(--app-text-2);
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

  .action-cell {
    display: inline-flex;
    gap: 2px;
    align-items: center;
    justify-content: center;
  }

  .role-form {
    padding-right: 12px;
  }

  .inline-field {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  .form-tip {
    font-size: 12px;
    line-height: 1.5;
    color: var(--app-text-3);
  }

  .menu-panel {
    width: 100%;
    overflow: hidden;
    border: 1px solid var(--app-glass-border);
    border-radius: var(--app-radius);
    background: var(--app-glass);
  }

  .menu-tools {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    padding: 6px 10px;
    border-bottom: 1px solid var(--app-glass-border);
  }

  .menu-count {
    font-size: 12px;
    color: var(--app-text-3);

    b {
      font-variant-numeric: tabular-nums;
      color: var(--app-text);
    }
  }

  .menu-actions {
    display: inline-flex;
    gap: 4px;
    align-items: center;
  }

  .menu-table {
    width: 100%;
    border: none;

    :deep(.el-table__inner-wrapper::before) {
      display: none;
    }
  }

  .menu-node {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    min-width: 0;
  }

  .menu-name {
    overflow: hidden;
    font-size: 12.5px;
    color: var(--app-text-2);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .th-tip {
    font-size: 12px;
    color: var(--app-text-2);
    cursor: help;
    border-bottom: 1px dashed var(--app-glass-border);
  }

  .tree-tip {
    margin: 6px 0 0;
  }
</style>
