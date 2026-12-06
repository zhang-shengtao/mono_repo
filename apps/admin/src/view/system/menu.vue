<script setup lang="ts">
  import type { MenuBody, MenuMeta, MenuNode, MenuType, UpdateMenuBody } from "@atoms/shared";
  import type { FormInstance, FormRules } from "element-plus";
  import { createMenu, deleteMenu, fetchMenuTree, updateMenu } from "@/api/menu";
  import { fetchCodeList, type CodeItem } from "@/api/code";
  import { isExternal } from "@/router/path";
  import { usePerms } from "@/composables/usePerms";
  import { t } from "@/i18";
  defineOptions({ name: "systemMenu" });

  const props = withDefaults(defineProps<{ toolbarTarget?: string }>(), { toolbarTarget: "" });
  const { has } = usePerms();

  type BaseColumn = InstanceType<GlobalComponents["MyTable"]>["$props"]["columns"][number];
  type TableColumn<Row> = Omit<BaseColumn, "children" | "prop" | "formatter"> & {
    children?: TableColumn<Row>[];
    prop?: string | ((scope: { row: Row; column: any; $index: number }) => unknown);
    formatter?: (scope: { row: Row; column: any; $index: number }) => unknown;
  };

  type TagType = "info" | "success" | "warning";

  const TYPE_OPTIONS: { value: MenuType; label: string; tag: TagType }[] = [
    { value: "directory", label: "目录", tag: "info" },
    { value: "page", label: "页面", tag: "success" },
    { value: "button", label: "按钮", tag: "warning" },
  ];
  const TYPE_LABEL = Object.fromEntries(TYPE_OPTIONS.map((item) => [item.value, item.label])) as Record<MenuType, string>;
  const TYPE_TAG = Object.fromEntries(TYPE_OPTIONS.map((item) => [item.value, item.tag])) as Record<MenuType, TagType>;
  const META_FIELD_NAMES = new Set(["title", "path", "keepAlive", "isScreen", "hidden", "target", "redirect"]);

  function typeLabel(type: MenuType) {
    return t(TYPE_LABEL[type] ?? "未知");
  }
  function typeTag(type: MenuType): TagType {
    return TYPE_TAG[type] ?? "info";
  }

  const columns = computed<TableColumn<MenuNode>[]>(() => [
    { label: t("菜单名称"), prop: (option) => t(String(option.row?.meta?.title || "未命名菜单")), minWidth: 200 },
    { label: t("类型"), slot: "type", header: "typeHeader", width: 80, align: "center" },
    { label: t("路由"), prop: (option) => option.row?.meta?.path || "-" },
    { label: t("权限码"), slot: "permission", minWidth: 200 },
    { label: t("排序"), prop: "sort", width: 80, align: "center" },
    { label: t("状态"), slot: "status", header: "statusHeader", width: 100, align: "center" },
    { label: t("操作"), slot: "action", width: 220, fixed: "right" },
  ]);

  const loading = ref(false);
  const rows = ref<MenuNode[]>([]);
  const keyword = ref("");
  const typeFilter = ref<MenuType | "">("");
  const statusFilter = ref<"" | "enabled" | "disabled">("");
  const statusBusy = reactive(new Set<number>());
  const visibleRows = computed(() => filterMenuTree(rows.value, keyword.value, typeFilter.value, statusFilter.value));
  const hasFilter = computed(() => Boolean(keyword.value.trim() || typeFilter.value || statusFilter.value));

  function resetFilters() {
    keyword.value = "";
    typeFilter.value = "";
    statusFilter.value = "";
  }

  function metaTitle(row?: { meta?: Partial<MenuMeta> | null }) {
    return t(String(row?.meta?.title || "未命名菜单"));
  }

  function filterMenuTree(nodes: MenuNode[], value: string, type: MenuType | "", status: "" | "enabled" | "disabled"): MenuNode[] {
    const normalized = value.trim().toLowerCase();

    return nodes.flatMap((node) => {
      const children = node.children ? filterMenuTree(node.children, value, type, status) : undefined;
      const typeMatches = !type || node.type === type;
      const statusMatches = !status || (status === "enabled" ? !node.is_disabled : node.is_disabled);
      const matches = [node.meta.title ?? "", node.meta.path ?? "", node.permission ?? ""].some((field) => field.toLowerCase().includes(normalized));
      if (!typeMatches || !statusMatches) {
        return children?.length ? [{ ...node, children }] : [];
      }
      if (!normalized || matches || children?.length) return [{ ...node, ...(children ? { children } : {}) }];
      return [];
    });
  }

  function normalizeMenuPath(value: string) {
    const raw = value.trim();
    if (isExternal(raw)) return raw;
    return raw.replace(/\/{2,}/g, "/").replace(/\/+$/, "") || "/";
  }

  function hasPathConflict(nodes: MenuNode[], path: string, currentId: number | null): MenuNode | undefined {
    for (const node of nodes) {
      if (node.type !== "button" && node.menus_id !== currentId && normalizeMenuPath(node.meta.path ?? "") === path) return node;
      const conflict = hasPathConflict(node.children ?? [], path, currentId);
      if (conflict) return conflict;
    }
    return undefined;
  }

  function findNode(nodes: MenuNode[], menus_id: number): MenuNode | undefined {
    for (const node of nodes) {
      if (node.menus_id === menus_id) return node;
      const hit = findNode(node.children ?? [], menus_id);
      if (hit) return hit;
    }
    return undefined;
  }

  function subtreeIds(nodes: MenuNode[], rootId: number | null) {
    const ids = new Set<number>();
    if (rootId === null) return ids;

    const walk = (node: MenuNode) => {
      ids.add(node.menus_id);
      (node.children ?? []).forEach(walk);
    };
    const root = findNode(nodes, rootId);
    if (root) walk(root);
    return ids;
  }

  async function loadTree() {
    loading.value = true;
    try {
      const result = await fetchMenuTree();
      rows.value = result.list;
    } catch {
      // 请求层已统一提示
    } finally {
      loading.value = false;
    }
  }

  function buildUpdateBody(row: MenuNode, is_disabled: boolean): UpdateMenuBody {
    return {
      menus_id: row.menus_id,
      type: row.type,
      parent_id: row.parent_id,
      meta: row.meta,
      permission: row.permission,
      sort: row.sort,
      is_disabled,
    };
  }

  async function toggleStatus(row: MenuNode, enabled: boolean) {
    if (statusBusy.has(row.menus_id)) return;
    statusBusy.add(row.menus_id);
    try {
      await updateMenu(buildUpdateBody(row, !enabled));
      row.is_disabled = !enabled;
      ElMessage.success(t(enabled ? "已启用" : "已禁用"));
    } catch {
      // 请求层已统一提示
    } finally {
      statusBusy.delete(row.menus_id);
    }
  }

  async function removeMenu(row: MenuNode) {
    if (row.children?.length) {
      ElMessage.warning(t("请先删除子级菜单"));
      return;
    }

    try {
      await ElMessageBox.confirm(t("确定删除「{name}」吗？该菜单上已分配的用户授权会一并清理。", { name: metaTitle(row) }), t("删除确认"), {
        type: "warning",
        confirmButtonText: t("删除"),
        cancelButtonText: t("取消"),
      });
    } catch {
      return;
    }

    try {
      await deleteMenu(row.menus_id);
      ElMessage.success(t("已删除"));
      await loadTree();
    } catch {
      // 请求层已统一提示
    }
  }

  const codes = ref<CodeItem[]>([]);
  const codesLoading = ref(false);
  const codeMap = computed(() => new Map(codes.value.map((item) => [item.code, item])));

  async function loadCodes(force = false) {
    if (!force && codes.value.length > 0) return;
    codesLoading.value = true;
    try {
      codes.value = (await fetchCodeList()).list;
    } catch {
      codes.value = [];
    } finally {
      codesLoading.value = false;
    }
  }

  function codeOptionDisabled(item: CodeItem) {
    if (item.is_disabled) return true;
    return item.bind_menu_id !== null && item.bind_menu_id !== form.value.menus_id;
  }

  function codeTagText(item: CodeItem) {
    if (item.is_disabled) return t("已禁用");
    if (item.bind_menu_id !== null) return item.bind_menu_id === form.value.menus_id ? t("当前绑定") : t("已绑定：{title}", { title: item.bind_menu_title ?? item.bind_menu_id });
    return t("可绑定");
  }

  function codeTagType(item: CodeItem): TagType {
    if (item.is_disabled) return "info";
    if (item.bind_menu_id !== null) return "warning";
    return "success";
  }

  function permissionHint(permission: string | null) {
    if (!permission) return "";
    const item = codeMap.value.get(permission);
    return item ? `${item.name}${item.scope ? ` · ${item.scope}` : ""}` : "";
  }

  const optionsTree = ref<MenuNode[]>([]);
  const optionsLoading = ref(false);

  async function loadOptions() {
    optionsLoading.value = true;
    try {
      optionsTree.value = (await fetchMenuTree()).list;
    } catch {
      optionsTree.value = [];
    } finally {
      optionsLoading.value = false;
    }
  }

  interface ParentOption {
    value: number;
    label: string;
    children?: ParentOption[];
  }

  const parentTreeData = computed<ParentOption[]>(() => {
    const excluded = subtreeIds(optionsTree.value, form.value.menus_id);
    if (form.value.type === "button") return pageOptions(optionsTree.value, "", excluded);
    return [{ value: 0, label: t("顶级菜单"), children: directoryOptions(optionsTree.value, excluded) }];
  });

  function directoryOptions(nodes: MenuNode[], excluded: Set<number>): ParentOption[] {
    return nodes
      .filter((node) => node.type === "directory" && !excluded.has(node.menus_id))
      .map((node) => ({ value: node.menus_id, label: metaTitle(node), children: directoryOptions(node.children ?? [], excluded) }));
  }

  function pageOptions(nodes: MenuNode[], prefix: string, excluded: Set<number>): ParentOption[] {
    const result: ParentOption[] = [];
    for (const node of nodes) {
      const label = prefix ? `${prefix} / ${metaTitle(node)}` : metaTitle(node);
      if (node.type === "page") {
        if (!excluded.has(node.menus_id)) result.push({ value: node.menus_id, label });
        continue;
      }
      if (node.type === "directory") result.push(...pageOptions(node.children ?? [], label, excluded));
    }
    return result;
  }

  function emptyForm() {
    return {
      menus_id: null as number | null,
      type: "directory" as MenuType,
      parent_id: 0,
      metaExtras: {} as Record<string, unknown>,
      title: "",
      path: "",
      permission: null as string | null,
      sort: 0,
      is_disabled: false,
      keepAlive: false,
      isScreen: false,
      hidden: false,
      target: false,
      redirect: "",
    };
  }

  type MenuForm = ReturnType<typeof emptyForm>;

  const form = ref<MenuForm>(emptyForm());
  const formRef = useTemplateRef<FormInstance>("formRef");
  const dialogVisible = ref(false);
  const dialogTitle = ref("");
  const submitting = ref(false);

  const editingHasChildren = ref(false);

  const typeChoices = computed(() => {
    const parent = form.value.parent_id ? findNode(optionsTree.value, form.value.parent_id) : undefined;
    if (parent?.type === "page") return TYPE_OPTIONS.filter((item) => item.value === "button");
    return TYPE_OPTIONS;
  });

  const rules = computed<FormRules>(() => {
    const result: FormRules = {
      title: [{ required: true, whitespace: true, message: t("请输入名称"), trigger: "blur" }],
      sort: [{ required: true, message: t("请输入排序值"), trigger: "change" }],
    };

    if (form.value.type !== "button") {
      result.path = [
        { required: true, message: t("请输入路由路径，如 /system/menu 或 https://example.com"), trigger: "blur" },
        { max: 500, message: t("路由路径不能超过500个字符"), trigger: "blur" },
        { pattern: /^(\/|https?:\/\/)/i, message: t("站内路径以 / 开头，外链以 http:// 或 https:// 开头"), trigger: "blur" },
        { pattern: /^\S+$/, message: t("路由路径不能包含空格"), trigger: "blur" },
        {
          validator: (_rule, value, callback) => {
            if (!value) return callback();
            if (form.value.type === "directory" && isExternal(String(value))) return callback(new Error(t("目录不能使用外链，外链请建为页面")));
            const conflict = hasPathConflict(optionsTree.value, normalizeMenuPath(String(value)), form.value.menus_id);
            if (conflict) return callback(new Error(t("路由路径已被「{title}」占用", { title: metaTitle(conflict) })));
            callback();
          },
          trigger: "blur",
        },
      ];
    }
    if (form.value.type === "directory") {
      result.redirect = [
        {
          validator: (_rule, value, callback) => {
            const redirect = String(value ?? "").trim();
            if (!redirect) return callback();
            if (redirect.length > 120) return callback(new Error(t("重定向路径不能超过120个字符")));
            if (/\s/.test(redirect)) return callback(new Error(t("重定向路径不能包含空格")));
            if (!redirect.startsWith("/")) return callback(new Error(t("重定向路径必须以 / 开头，例如 /system/menu")));
            callback();
          },
          trigger: "blur",
        },
      ];
    }
    if (form.value.type === "button") {
      result.permission = [{ required: true, message: t("按钮必须绑定权限码"), trigger: "change" }];
    }
    return result;
  });

  watch(
    () => form.value.type,
    (type) => {
      if (type === "directory") form.value.permission = null;
      const parent = form.value.parent_id ? findNode(optionsTree.value, form.value.parent_id) : undefined;
      const expected = type === "button" ? "page" : "directory";
      if (parent && parent.type !== expected) form.value.parent_id = 0;
    },
  );

  watch(
    () => form.value.parent_id,
    (value) => {
      if (!value) form.value.parent_id = 0;
    },
  );

  function resetForm() {
    Object.assign(form.value, emptyForm());
    editingHasChildren.value = false;
  }

  async function openCreate(parent?: MenuNode) {
    resetForm();
    form.value.parent_id = parent?.menus_id ?? 0;
    form.value.type = parent ? (parent.type === "page" ? "button" : "page") : "directory";
    dialogTitle.value = parent ? t(parent.type === "page" ? "新增按钮 · {title}" : "新增子级 · {title}", { title: metaTitle(parent) }) : t("新增顶级菜单");
    dialogVisible.value = true;
    await Promise.all([loadOptions(), loadCodes(true)]);
  }

  async function openEdit(row: MenuNode) {
    resetForm();
    dialogTitle.value = t("编辑{type}", { type: t(TYPE_LABEL[row.type]) });
    Object.assign(form.value, {
      menus_id: row.menus_id,
      type: row.type,
      parent_id: row.parent_id,
      metaExtras: Object.fromEntries(Object.entries(row.meta).filter(([key]) => !META_FIELD_NAMES.has(key))),
      title: row.meta.title ?? "",
      path: row.meta.path ?? "",
      permission: row.permission,
      sort: row.sort,
      is_disabled: row.is_disabled,
      keepAlive: row.meta.keepAlive === true,
      isScreen: row.meta.isScreen === true,
      hidden: row.meta.hidden === true,
      target: row.meta.target === true,
      redirect: row.meta.redirect ?? "",
    });
    dialogVisible.value = true;
    await Promise.all([loadOptions(), loadCodes(true)]);

    editingHasChildren.value = (findNode(optionsTree.value, row.menus_id)?.children?.length ?? 0) > 0;
  }

  function buildMeta(): MenuMeta {
    const meta: MenuMeta = { ...form.value.metaExtras, title: form.value.title.trim() };
    if (form.value.type === "button") return meta;

    meta.path = normalizeMenuPath(form.value.path);

    if (form.value.type === "directory") {
      if (form.value.redirect.trim()) meta.redirect = form.value.redirect.trim().replace(/\/{2,}/g, "/");
      return meta;
    }

    if (isExternal(meta.path)) return meta;

    meta.keepAlive = form.value.keepAlive;
    meta.isScreen = form.value.isScreen;
    meta.hidden = form.value.hidden;
    meta.target = form.value.target;
    return meta;
  }

  async function submit() {
    if (optionsLoading.value) {
      ElMessage.warning(t("菜单选项还在加载，请稍后重试"));
      return;
    }
    if (form.value.type === "button" && !form.value.parent_id) {
      ElMessage.warning(t("按钮必须挂在页面下，请选择上级页面"));
      return;
    }

    const valid = await formRef.value?.validate().catch(() => false);
    if (!valid) return;

    const body: MenuBody = {
      type: form.value.type,
      parent_id: form.value.parent_id,
      meta: buildMeta(),
      permission: form.value.type === "directory" ? null : form.value.permission?.trim() || null,
      sort: form.value.sort,
      is_disabled: form.value.is_disabled,
    };

    submitting.value = true;
    try {
      if (form.value.menus_id) await updateMenu({ ...body, menus_id: form.value.menus_id });
      else await createMenu(body);
      ElMessage.success(t(form.value.menus_id ? "已保存" : "已创建"));
      dialogVisible.value = false;
      await loadTree();
    } catch {
      // 请求层已统一提示，弹窗保持打开方便修改
    } finally {
      submitting.value = false;
    }
  }

  function handleDialogClosed() {
    formRef.value?.clearValidate();
    resetForm();
  }

  onMounted(() => {
    void loadTree();
    void loadCodes();
  });
</script>

<template>
  <div class="menu-page">
    <teleport :to="props.toolbarTarget" :disabled="!props.toolbarTarget">
      <header class="menu-toolbar">
        <el-input v-model="keyword" class="toolbar-search" clearable :placeholder="t('名称 / 路径 / 权限码')">
          <template #prefix><my-icon name="Search" :size="14" /></template>
        </el-input>

        <el-button v-if="hasFilter" text @click="resetFilters">{{ t("清空筛选") }}</el-button>

        <el-button v-if="has('system:menu:add')" type="primary" @click="openCreate()">
          <my-icon name="Plus" :size="14" class="btn-icon" />
          {{ t("新增顶级菜单") }}
        </el-button>
      </header>
    </teleport>

    <my-table v-loading="loading" :data="visibleRows" :columns="columns" row-key="menus_id" :tree-props="{ children: 'children' }" :default-expand-all="true" size="small" border>
      <template #type="{ row }">
        <el-tag size="small" :type="typeTag(row.type)" effect="light">{{ typeLabel(row.type) }}</el-tag>
      </template>

      <template #typeHeader>
        <el-select v-model="typeFilter" class="header-filter" clearable size="small" :placeholder="t('类型')">
          <el-option v-for="item in TYPE_OPTIONS" :key="item.value" :label="t(item.label)" :value="item.value" />
        </el-select>
      </template>

      <template #permission="{ row }">
        <el-tooltip v-if="permissionHint(row.permission)" :content="permissionHint(row.permission)" placement="top">
          <code class="code-text">{{ row.permission }}</code>
        </el-tooltip>
        <code v-else-if="row.permission" class="code-text">{{ row.permission }}</code>
        <span v-else-if="row.type === 'button'" class="cell-muted">{{ t("未绑定") }}</span>
        <span v-else class="cell-muted">—</span>
      </template>
      <template #status="{ row }">
        <span class="status-cell">
          <el-switch v-if="has('system:menu:put')" :model-value="!row.is_disabled" size="small" :loading="statusBusy.has(row.menus_id)" @change="(value) => toggleStatus(row, Boolean(value))" />
          <span class="status-text">{{ t(row.is_disabled ? "已禁用" : "启用") }}</span>
        </span>
      </template>

      <template #statusHeader>
        <el-select v-model="statusFilter" class="header-filter" clearable size="small" :placeholder="t('状态')">
          <el-option :label="t('启用')" value="enabled" />
          <el-option :label="t('已禁用')" value="disabled" />
        </el-select>
      </template>
      <template #action="{ row }">
        <span class="action-cell">
          <el-button v-if="row.type !== 'button' && has('system:menu:add')" link type="primary" size="small" @click="openCreate(row)">
            {{ t(row.type === "page" ? "加按钮" : "加子级") }}
          </el-button>
          <el-button v-if="has('system:menu:put')" link type="primary" size="small" @click="openEdit(row)">{{ t("编辑") }}</el-button>
          <el-tooltip v-if="has('system:menu:delete')" :disabled="!row.children?.length" :content="t('请先删除子级菜单')" placement="top">
            <span>
              <el-button link type="danger" size="small" :disabled="Boolean(row.children?.length)" @click="removeMenu(row)">{{ t("删除") }}</el-button>
            </span>
          </el-tooltip>
        </span>
      </template>
      <template #empty>
        <el-empty :description="t('暂无菜单，先新增一个目录吧')" :image-size="80" />
      </template>
    </my-table>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="640px" top="8vh" draggable :close-on-click-modal="false" append-to-body @closed="handleDialogClosed">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="98px" class="menu-form">
        <el-form-item :label="t('菜单类型')" prop="type">
          <span class="inline-field">
            <el-radio-group v-model="form.type" :disabled="editingHasChildren">
              <el-radio-button v-for="item in typeChoices" :key="item.value" :value="item.value">{{ t(item.label) }}</el-radio-button>
            </el-radio-group>
            <span v-if="editingHasChildren" class="form-tip">{{ t("已有子级，不能修改类型") }}</span>
          </span>
        </el-form-item>

        <el-form-item :label="t('上级菜单')" prop="parent_id">
          <el-tree-select
            v-model="form.parent_id"
            :data="parentTreeData"
            :props="{ label: 'label', children: 'children' }"
            :loading="optionsLoading"
            check-strictly
            filterable
            default-expand-all
            :placeholder="t('顶级菜单')"
            class="field-full"
          />
        </el-form-item>

        <el-form-item :label="`${t(TYPE_LABEL[form.type])}${t('名称')}`" prop="title">
          <el-input v-model="form.title" maxlength="30" show-word-limit :placeholder="t('请输入名称')" />
        </el-form-item>

        <el-form-item v-if="form.type !== 'button'" :label="t('路由路径')" prop="path">
          <el-input v-model="form.path" :placeholder="form.type === 'directory' ? t('如 /system') : t('站内如 /system/menu，外链如 https://example.com')" />
        </el-form-item>

        <el-form-item v-if="form.type === 'directory'" :label="t('重定向')" prop="redirect">
          <el-input v-model="form.redirect" clearable :placeholder="t('可选，目录默认落到哪个页面，如 /system/menu')" />
        </el-form-item>

        <el-form-item v-if="form.type !== 'directory'" :label="t('权限码')" prop="permission">
          <el-select
            v-model="form.permission"
            class="field-full"
            filterable
            clearable
            :loading="codesLoading"
            :placeholder="form.type === 'button' ? t('按钮必须绑定权限码') : t('可选：绑定页面级权限码')"
          >
            <el-option v-for="item in codes" :key="item.code" :label="item.code" :value="item.code" :disabled="codeOptionDisabled(item)">
              <span class="code-option">
                <code class="code-text">{{ item.code }}</code>
                <span class="code-option-name">{{ item.name }}</span>
                <el-tag size="small" :type="codeTagType(item)" effect="plain">{{ codeTagText(item) }}</el-tag>
              </span>
            </el-option>
          </el-select>
        </el-form-item>

        <el-form-item v-else :label="t('权限码')">
          <span class="form-tip">{{ t("目录只做分组，不绑定权限码；权限由下面的页面 / 按钮各自持有") }}</span>
        </el-form-item>

        <div class="field-row">
          <el-form-item :label="t('排序')" prop="sort" class="field-row-item">
            <el-input-number v-model="form.sort" class="field-full" :min="0" :max="9999" controls-position="right" />
          </el-form-item>

          <el-form-item v-if="form.menus_id ? has('system:menu:put') : has('system:menu:add')" :label="t('状态')" class="field-row-item">
            <el-switch :model-value="!form.is_disabled" :active-text="t('启用')" :inactive-text="t('禁用')" inline-prompt @change="(value) => (form.is_disabled = !value)" />
          </el-form-item>
        </div>

        <el-form-item v-if="form.type === 'page'" :label="t('页面配置')">
          <span class="check-group">
            <el-checkbox v-model="form.keepAlive">{{ t("keep-alive 缓存") }}</el-checkbox>
            <el-checkbox v-model="form.isScreen">{{ t("占满内容区") }}</el-checkbox>
            <el-checkbox v-model="form.hidden">{{ t("不进菜单 / 页签") }}</el-checkbox>
            <el-checkbox v-model="form.target">{{ t("新窗口打开") }}</el-checkbox>
          </span>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">{{ t("取消") }}</el-button>
        <el-button v-if="form.menus_id ? has('system:menu:put') : has('system:menu:add')" type="primary" :loading="submitting" @click="submit">{{ t("确定") }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
  .menu-page {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .menu-toolbar {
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

  .cell-muted {
    font-size: 12px;
    color: var(--app-text-3);
  }

  .code-text {
    padding: 1px 6px;
    font-family: ui-monospace, sfmono-regular, menlo, monospace;
    font-size: 12px;
    color: var(--app-primary);
    background-color: color-mix(in srgb, var(--app-primary) 10%, transparent);
    border-radius: 5px;
  }

  .status-cell {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    justify-content: center;
  }

  .status-text {
    font-size: 12px;
    color: var(--app-text-3);
  }

  .action-cell {
    display: inline-flex;
    gap: 2px;
    align-items: center;
    justify-content: center;
  }

  .menu-form {
    padding-right: 12px;
  }

  .field-full {
    width: 100%;
  }

  .field-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0 12px;
  }

  .field-row-item {
    min-width: 0;
  }

  .inline-field {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  .check-group {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 2px 14px;
    align-items: center;
  }

  .form-tip {
    font-size: 12px;
    line-height: 1.5;
    color: var(--app-text-3);
  }

  .code-option {
    display: flex;
    gap: 8px;
    align-items: center;
    min-width: 0;
  }

  .code-option-name {
    flex: 1;
    overflow: hidden;
    font-size: 12px;
    color: var(--app-text-3);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
