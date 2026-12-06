<script setup lang="ts">
  import type { FileInfo } from "@atoms/shared";
  import { fileNameSchema, fileTypes, imageTypes } from "@atoms/shared";
  import { Delete, Download, EditPen, ZoomIn } from "@element-plus/icons-vue";
  import type { InputInstance } from "element-plus";
  import { deleteFile, fileDetail, fileDownload, listFiles, renameFile, uploadFile, type FileRow, type FileUsage } from "@/api/files";

  const open = defineModel<boolean>({ required: true });
  const props = withDefaults(defineProps<{ usage?: FileUsage; multiple?: boolean; selectedIds?: number[] }>(), { usage: "attachment" });
  const emit = defineEmits<{ confirm: [files: FileInfo[]] }>();
  const page = ref(1);
  const search = ref("");
  const rows = ref<FileRow[]>([]);
  const total = ref(0);
  const selected = ref<number[]>([]);
  const busy = ref(false);
  const loading = ref(false);
  const input = ref<HTMLInputElement>();
  const type = ref("");
  const extensions = ref<string[]>([]);
  const dragDepth = ref(0);
  const preview = ref("");
  const failed = ref<number[]>([]);
  const downloading = reactive(new Set<number>());
  const renameOpen = ref(false);
  const editing = ref<FileRow>();
  const nameInput = ref<InputInstance>();
  const newName = ref("");
  const nameError = ref("");
  const renaming = ref(false);
  const deleting = reactive(new Set<number>());
  function formatFileSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    const units = ["KB", "MB", "GB", "TB"];
    let size = bytes / 1024;
    let unit = 0;
    while (size >= 1024 && unit < units.length - 1) {
      size /= 1024;
      unit++;
    }
    return `${size.toFixed(1)} ${units[unit]}`;
  }
  async function enlarge(id: number) {
    const current = session;
    const file = await fileDetail(id);
    if (session === current) preview.value = file.url;
  }
  async function download(id: number) {
    if (downloading.has(id)) return;
    downloading.add(id);
    try {
      const { url } = await fileDownload(id);
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.click();
    } catch {
      // 请求层已显示错误。
    } finally {
      downloading.delete(id);
    }
  }
  let version = 0;
  let session = 0;
  async function refresh() {
    const current = ++version;
    loading.value = true;
    try {
      const result = await listFiles(page.value, search.value, props.usage, type.value || undefined);
      if (current === version) {
        rows.value = result.list;
        extensions.value = result.extensions;
        total.value = result.total;
      }
    } finally {
      if (current === version) loading.value = false;
    }
  }
  watch(
    open,
    (value) => {
      session++;
      type.value = "";
      preview.value = "";
      renameOpen.value = false;
      failed.value = [];
      dragDepth.value = 0;
      version++;
      if (!value) return;
      page.value = 1;
      search.value = "";
      rows.value = [];
      extensions.value = [];
      total.value = 0;
      selected.value = [...(props.selectedIds ?? [])];
      void refresh();
    },
    { immediate: true },
  );
  function toggle(id: number) {
    if (!props.multiple) {
      selected.value = [id];
      return;
    }
    selected.value = selected.value.includes(id) ? selected.value.filter((v) => v !== id) : [...selected.value, id];
  }
  function find() {
    page.value = 1;
    void refresh();
  }
  function startRename(row: FileRow) {
    editing.value = row;
    newName.value = row.name;
    nameError.value = "";
    renameOpen.value = true;
  }
  async function saveRename() {
    const row = editing.value;
    if (!row || renaming.value) return;
    const result = fileNameSchema.safeParse(newName.value);
    if (!result.success) {
      nameError.value = result.error.issues[0].message;
      return;
    }
    const current = session;
    renaming.value = true;
    try {
      const file = await renameFile(row.id, result.data);
      if (current !== session) return;
      rows.value = rows.value.map((item) => (item.id === file.id ? { ...item, name: file.name } : item));
      renameOpen.value = false;
      ElMessage.success("文件名已更新");
      if (search.value.trim()) page.value = 1;
      await refresh();
    } catch {
      // 请求层已显示错误，保留输入以便重试。
    } finally {
      renaming.value = false;
    }
  }
  async function removeFile(row: FileRow) {
    if (deleting.has(row.id)) return;
    try {
      await ElMessageBox.confirm(`确定删除文件“${row.name}.${row.extension}”吗？删除后无法恢复。`, "删除文件", {
        confirmButtonText: "删除",
        cancelButtonText: "取消",
        type: "warning",
      });
    } catch {
      return;
    }
    deleting.add(row.id);
    try {
      await deleteFile(row.id);
      selected.value = selected.value.filter((id) => id !== row.id);
      if (rows.value.length === 1 && page.value > 1) page.value--;
      await refresh();
      ElMessage.success("文件已删除");
    } catch {
      // 请求层已显示错误。
    } finally {
      deleting.delete(row.id);
    }
  }
  async function upload(event: Event) {
    const el = event.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = "";
    await send(file);
  }
  async function send(file?: File) {
    if (!file || busy.value) return;
    const current = session;
    busy.value = true;
    try {
      const detail = await uploadFile(file, props.usage);
      if (current !== session) return;
      type.value = "";
      toggle(detail.id);
      search.value = "";
      page.value = 1;
      await refresh();
    } catch {
      // 请求层已显示上传失败原因。
    } finally {
      busy.value = false;
    }
  }
  async function confirm() {
    const current = session;
    busy.value = true;
    try {
      const details = await Promise.all(selected.value.map(fileDetail));
      if (current !== session) return;
      emit("confirm", details);
      open.value = false;
    } finally {
      busy.value = false;
    }
  }
</script>
<template>
  <el-dialog v-model="open" class="file-picker-dialog" title="选择我的文件" width="min(840px, 95vw)" append-to-body>
    <section
      class="library"
      @dragenter.prevent="dragDepth++"
      @dragover.prevent
      @dragleave.prevent="dragDepth = Math.max(0, dragDepth - 1)"
      @drop.prevent="
        dragDepth = 0;
        send($event.dataTransfer?.files[0]);
      "
    >
      <div v-if="dragDepth" class="drop">松开以上传文件</div>
      <div class="tools">
        <el-input class="file-search" v-model="search" clearable placeholder="搜索文件名" @clear="find" @keyup.enter="find">
          <template #prepend>
            <el-select v-model="type" :placeholder="usage === 'avatar' ? '全部图片' : '全部类型'" aria-label="文件类型" @change="find">
              <el-option :label="usage === 'avatar' ? '全部图片' : '全部类型'" value="" />
              <el-option v-for="ext in extensions" :key="ext" :label="ext.toUpperCase()" :value="ext" />
            </el-select>
          </template>
          <template #append
            ><el-button aria-label="搜索" @click="find"><my-icon name="Search" /></el-button
          ></template>
        </el-input>
        <el-button type="primary" :loading="busy" @click="input?.click()">上传文件</el-button>
        <input hidden ref="input" type="file" :accept="(usage === 'avatar' ? imageTypes : fileTypes).join(',')" @change="upload" />
      </div>
      <div class="scroll" v-loading="loading">
        <el-empty v-if="!rows.length && !loading" :description="search || type ? '没有匹配的文件' : '还没有上传文件'" />
        <div class="grid">
          <article v-for="row in rows" :key="row.id" class="file-tile" :class="{ chosen: selected.includes(row.id) }">
            <button
              class="card"
              type="button"
              :aria-label="row.name + '.' + row.extension"
              :aria-pressed="selected.includes(row.id)"
              :title="row.name + '.' + row.extension"
              @click="toggle(row.id)"
            ></button>
            <div class="visual">
              <img v-if="row.preview_url && !failed.includes(row.id)" loading="lazy" :src="row.preview_url" alt="" @error="failed.push(row.id)" />
              <span v-else class="document" :data-ext="row.extension">{{ row.extension.toUpperCase() }}</span>
            </div>
            <div class="preview-actions">
              <button v-if="row.preview_url" class="tile-action" type="button" title="放大预览" :aria-label="'放大 ' + row.name" @click="enlarge(row.id)">
                <ZoomIn />
              </button>
              <button class="tile-action" type="button" title="下载" :aria-label="'下载 ' + row.name + '.' + row.extension" :disabled="downloading.has(row.id)" @click="download(row.id)">
                <Download />
              </button>
              <button class="tile-action delete-action" type="button" title="删除" :aria-label="'删除 ' + row.name + '.' + row.extension" :disabled="deleting.has(row.id)" @click="removeFile(row)">
                <Delete />
              </button>
            </div>
            <div class="metadata">
              <div class="name-row">
                <strong>{{ row.name }}.{{ row.extension }}</strong>
                <button class="tile-action rename" type="button" title="重命名" :aria-label="'重命名 ' + row.name + '.' + row.extension" :disabled="renaming" @click="startRename(row)">
                  <EditPen />
                </button>
              </div>
              <div class="file-details">
                <small>{{ formatFileSize(row.size_bytes) }}</small>
                <time v-if="row.created_at" :datetime="row.created_at" title="上传时间">{{ row.created_at }}</time>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
    <template #footer
      ><div class="footer">
        <span>已选 {{ selected.length }} 项</span>
        <el-pagination v-if="total > 20" v-model:current-page="page" :total="total" :page-size="20" layout="prev, pager, next" :pager-count="5" @current-change="refresh" />
        <div><el-button @click="open = false">取消</el-button><el-button type="primary" :disabled="busy || !selected.length" @click="confirm">确定</el-button></div>
      </div></template
    >
    <el-image-viewer v-if="preview" :url-list="[preview]" teleported @close="preview = ''" />
    <el-dialog
      v-model="renameOpen"
      class="file-picker-dialog"
      title="重命名文件"
      width="min(420px, 92vw)"
      append-to-body
      :close-on-click-modal="false"
      :close-on-press-escape="!renaming"
      :show-close="!renaming"
      @opened="nameInput?.select()"
    >
      <el-form label-position="top" @submit.prevent="saveRename">
        <el-form-item label="文件名" :error="nameError">
          <el-input ref="nameInput" v-model="newName" maxlength="255" :disabled="renaming" @input="nameError = ''">
            <template #append>.{{ editing?.extension }}</template>
          </el-input>
        </el-form-item>
        <div class="rename-footer">
          <el-button :disabled="renaming" @click="renameOpen = false">取消</el-button>
          <el-button type="primary" native-type="submit" :loading="renaming" :disabled="newName === editing?.name">保存</el-button>
        </div>
      </el-form>
    </el-dialog>
  </el-dialog>
</template>
<style scoped>
  :global(.el-dialog.file-picker-dialog) {
    background-color: var(--app-surface-solid);
  }
  .library,
  .file-tile {
    position: relative;
  }
  .tools,
  .footer {
    display: flex;
    gap: 12px;
    align-items: center;
  }
  .file-search {
    flex: 1;
    min-width: 0;
  }
  .file-search {
    border-radius: var(--app-radius-sm);
    outline: 1px solid transparent;
    transition: outline-color var(--app-dur) var(--app-ease);
  }
  .file-search:focus-within {
    outline-color: color-mix(in srgb, var(--app-primary) 45%, var(--app-glass-border));
  }
  .file-search :deep(.el-input__wrapper.is-focus),
  .file-search :deep(.el-select__wrapper.is-focused) {
    box-shadow: inset 0 0 0 1px var(--app-glass-border);
  }
  .tools .el-select {
    width: 140px;
    flex-shrink: 0;
  }
  .scroll {
    height: min(48vh, 440px);
    overflow: auto;
    margin-top: 16px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 160px), 1fr));
    gap: 12px;
    padding: 3px;
  }
  .file-tile {
    padding: 6px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 12px;
    background: var(--el-bg-color);
    transition: border-color var(--app-dur) var(--app-ease);
  }
  .file-tile:hover {
    border-color: var(--el-border-color-darker);
  }
  .file-tile.chosen {
    border-color: var(--el-color-primary-light-3);
  }
  .card {
    position: absolute;
    inset: 0;
    z-index: 1;
    padding: 0;
    border: 0;
    border-radius: inherit;
    background: transparent;
    cursor: pointer;
  }
  .visual {
    display: grid;
    place-items: center;
    aspect-ratio: 3 / 2;
    overflow: hidden;
    border-radius: 7px;
    background: var(--el-fill-color-light);
  }
  .visual img {
    min-height: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .metadata {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
    padding: 4px 4px 5px;
  }
  .name-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
  }
  .name-row strong {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--el-text-color-primary);
    font-size: 14px;
    font-weight: 600;
  }
  .file-details {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 6px;
    color: var(--el-text-color-secondary);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .file-details small {
    font-size: inherit;
  }
  .document {
    background: #64748b;
    color: white;
    padding: 20px 9px 8px;
    border-radius: 4px;
    clip-path: polygon(0 0, 73% 0, 100% 23%, 100% 100%, 0 100%);
    font-weight: 700;
  }
  .document[data-ext="pdf"] {
    background: #bc3945;
  }
  .document[data-ext="xlsx"] {
    background: #218051;
  }
  .document[data-ext="docx"] {
    background: #386db9;
  }
  .document[data-ext="zip"],
  .document[data-ext="pptx"] {
    background: #ad6224;
  }
  .tile-action {
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    width: 28px;
    height: 28px;
    border-radius: 7px;
    cursor: pointer;
  }
  .tile-action svg {
    width: 16px;
    height: 16px;
  }
  .tile-action:disabled {
    cursor: default;
    opacity: 0.6;
  }
  .card:focus-visible,
  .tile-action:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 1px;
  }
  .preview-actions {
    position: absolute;
    z-index: 2;
    top: 12px;
    left: 12px;
    display: flex;
    gap: 4px;
  }
  .preview-actions .tile-action {
    color: white;
    background: #182133c9;
  }
  .preview-actions .tile-action:hover {
    background: #182133;
  }
  .preview-actions .delete-action:hover {
    color: white;
    background: var(--el-color-danger);
  }
  .rename {
    position: relative;
    z-index: 2;
    flex-shrink: 0;
    height: 24px;
    color: var(--el-text-color-secondary);
    background: transparent;
  }
  .rename:hover,
  .rename:focus-visible {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-8);
  }
  .rename-footer {
    display: flex;
    justify-content: flex-end;
  }
  .drop {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: grid;
    place-items: center;
    background: var(--el-bg-color);
    border: 2px dashed var(--el-color-primary);
    pointer-events: none;
  }
  .footer {
    justify-content: space-between;
    flex-wrap: wrap;
  }
  @media (max-width: 620px) {
    .tools {
      flex-wrap: wrap;
    }
    .tools .el-input {
      flex: 1;
      min-width: 120px;
    }
    .tools .el-select {
      width: 106px;
    }
  }
</style>
