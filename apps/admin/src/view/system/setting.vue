<script setup lang="ts">
  import { providers, storageFormSchema, type StorageForm, type StorageProvider, type StorageSettings } from "@atoms/shared";
  import { activateStorage, readStorage, saveStorage, testStorage } from "@/api/files";
  const names = { cos: "腾讯云 COS", oss: "阿里云 OSS", s3: "Amazon S3", minio: "MinIO" };
  const regions = { cos: "ap-guangzhou", oss: "oss-cn-hangzhou", s3: "us-east-1", minio: "us-east-1" };
  const selected = ref<StorageProvider>("cos");
  const settings = ref<StorageSettings>({ configs: [], activeId: null, activeProvider: null });
  const form = ref<StorageForm>({ provider: "cos", region: "", bucket: "", accessKey: "", secret: "", endpoint: "" });
  const saved = computed(() => settings.value.configs.find((c) => c.provider === selected.value));
  const busy = ref(false);
  function fill() {
    Object.assign(form.value, { region: regions[selected.value], bucket: "", endpoint: "", accessKey: "" }, saved.value, { provider: selected.value, secret: "" });
  }
  watch(selected, fill);
  async function load() {
    settings.value = await readStorage();
    fill();
  }
  onMounted(async () => {
    busy.value = true;
    try {
      await load();
      selected.value = settings.value.activeProvider ?? "cos";
    } finally {
      busy.value = false;
    }
  });
  const changed = computed(() => !saved.value || !!form.value.secret || (["bucket", "region", "accessKey", "endpoint"] as const).some((k) => form.value[k] !== saved.value?.[k]));
  async function run(action: "save" | "test" | "activate") {
    busy.value = true;
    try {
      if (action === "save") {
        const parsed = storageFormSchema.safeParse(form.value);
        if (!parsed.success) {
          ElMessage.warning("请检查桶名、地域、访问密钥和服务地址");
          return;
        }
        await saveStorage(parsed.data);
      } else if (saved.value) {
        if (action === "test") await testStorage(saved.value.id);
        else await activateStorage(saved.value.id);
      }
      await load();
      ElMessage.success({ save: "配置已保存", test: "连接测试成功", activate: "已启用该配置" }[action]);
    } finally {
      busy.value = false;
    }
  }
</script>

<template>
  <el-card v-loading="busy">
    <el-tabs model-value="storage">
      <el-tab-pane label="存储配置" name="storage">
        <p>
          当前上传存储：<strong>{{ settings.activeProvider ? names[settings.activeProvider] : "尚未启用" }}</strong>
        </p>
        <el-radio-group v-model="selected">
          <el-radio-button v-for="key in providers" :key="key" :value="key">{{ names[key] }}</el-radio-button>
        </el-radio-group>
        <el-form label-position="top" class="storage-form" @submit.prevent="run('save')">
          <el-form-item label="桶名称"><el-input v-model.trim="form.bucket" :placeholder="selected === 'cos' ? '例如 assets-1250000000' : '私有存储桶名称'" /></el-form-item>
          <el-form-item label="地域"><el-input v-model.trim="form.region" :placeholder="regions[selected]" /></el-form-item>
          <el-form-item v-if="selected === 'minio'" label="服务地址"><el-input v-model.trim="form.endpoint" placeholder="https://minio.example.com" /></el-form-item>
          <el-form-item :label="selected === 'cos' ? 'SecretId' : 'Access Key ID'"><el-input v-model.trim="form.accessKey" autocomplete="off" /></el-form-item>
          <el-form-item :label="selected === 'cos' ? 'SecretKey' : 'Secret Access Key'"
            ><el-input v-model="form.secret" type="password" show-password autocomplete="new-password" :placeholder="saved ? '已保存，留空保留原密钥' : '输入密钥'"
          /></el-form-item>
          <el-button native-type="submit" :disabled="busy || !changed">保存配置</el-button>
          <el-button :disabled="busy || changed" @click="run('test')">测试连接</el-button>
          <el-button type="primary" :disabled="busy || changed || saved?.id === settings.activeId" @click="run('activate')">启用此配置</el-button>
        </el-form>
      </el-tab-pane>
    </el-tabs>
  </el-card>
</template>

<style scoped>
  .storage-form {
    max-width: 520px;
    margin-top: 24px;
  }
</style>
