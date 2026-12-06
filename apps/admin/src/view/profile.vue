<script setup lang="ts">
  import type { FileInfo } from "@atoms/shared";
  import FilePicker from "@/components/FilePicker.vue";
  import { http } from "@/utils/request";
  import { userPinia } from "@/pinia";
  const user = userPinia();
  const router = useRouter();
  const picker = ref(false);
  const saving = ref(false);
  const changing = ref(false);
  const current = ref("");
  const next = ref("");
  const confirmation = ref("");
  onMounted(user.refreshAvatar);
  async function select([file]: FileInfo[]) {
    saving.value = true;
    try {
      if (await user.updateAvatar(file)) ElMessage.success("头像已更新");
    } finally {
      saving.value = false;
    }
  }
  async function changePassword() {
    if (changing.value) return;
    if (next.value !== confirmation.value) return ElMessage.warning("两次输入的新密码不一致");
    changing.value = true;
    try {
      await http.put("/auth/password", { password: current.value, newPassword: next.value });
      user.reset();
      await router.replace({ name: "login" });
      ElMessage.success("密码已更新，请重新登录");
    } finally {
      changing.value = false;
    }
  }
</script>
<template>
  <main class="profile">
    <el-card
      ><template #header>个人资料</template>
      <div class="identity">
        <el-avatar :size="68" :src="user.avatarUrl">{{ user.userInfo.nickname.slice(0, 1) }}</el-avatar>
        <div>
          <strong>{{ user.userInfo.nickname }}</strong>
          <p>{{ user.userInfo.account }}</p>
        </div>
        <el-button :loading="saving" @click="picker = true">更换头像</el-button>
      </div>
    </el-card>
    <el-card
      ><template #header>修改密码</template>
      <el-form label-position="top" @submit.prevent="changePassword">
        <el-form-item label="当前密码"><el-input v-model="current" required type="password" autocomplete="current-password" show-password /></el-form-item>
        <el-form-item label="新密码"
          ><el-input v-model="next" required minlength="6" maxlength="128" placeholder="6 至 128 个字符" type="password" autocomplete="new-password" show-password
        /></el-form-item>
        <el-form-item label="确认新密码"><el-input v-model="confirmation" required type="password" autocomplete="new-password" show-password /></el-form-item>
        <el-button native-type="submit" type="primary" :loading="changing">保存新密码</el-button>
      </el-form>
    </el-card>
    <FilePicker v-model="picker" usage="avatar" :selected-ids="user.userInfo.avatar_file_id ? [user.userInfo.avatar_file_id] : []" @confirm="select" />
  </main>
</template>
<style scoped>
  .profile {
    max-width: 760px;
    display: grid;
    gap: 16px;
  }
  .identity {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
  }
  .identity p {
    margin: 4px 0;
    color: var(--el-text-color-secondary);
  }
  .identity button {
    margin-left: auto;
  }
  .el-form {
    max-width: 420px;
  }
</style>
