<script setup lang="ts">
import {
  closeClosetUser,
  purgeClosetUser,
  type ClosetUserSummary
} from "@/api/closet/users";
import { useCurrentPermissions } from "@/composables/useCurrentPermissions";
import { message } from "@/utils/message";
import { computed, ref, watch } from "vue";

/** 注销账号或立即删除。已经注销的账号只剩“立即删除”，不再让选。 */
const props = defineProps<{
  modelValue: boolean;
  user?: Pick<
    ClosetUserSummary,
    "username" | "displayName" | "deactivatedAtMs"
  >;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  /** deleted：账号已经不在了；否则仍在，状态有变化。 */
  done: [deleted: boolean];
}>();
const { can } = useCurrentPermissions();
const when = ref<"later" | "now">("later");
const confirm = ref("");
const saving = ref(false);
const errorText = ref("");
const closed = computed(() => Boolean(props.user?.deactivatedAtMs));
const now = computed(() => closed.value || when.value === "now");
const matches = computed(
  () => Boolean(props.user) && confirm.value.trim() === props.user?.username
);
watch(
  () => props.modelValue,
  open => {
    if (!open) return;
    when.value = "later";
    confirm.value = "";
    errorText.value = "";
  }
);
const reason = (error: unknown) =>
  (error as { response?: { data?: { code?: string; message?: string } } })
    ?.response?.data?.message || "没有成功，请刷新后重试";
const submit = async () => {
  if (!props.user || !matches.value || saving.value) return;
  if (!can("closet:user:delete")) return;
  const { username } = props.user;
  // 开始后父级会刷新 user，先记下这次要做什么。
  const remove = now.value;
  const alreadyClosed = closed.value;
  let changed = false;
  saving.value = true;
  errorText.value = "";
  try {
    if (!alreadyClosed) {
      await closeClosetUser(username);
      changed = true;
    }
    let deleted = false;
    if (remove) {
      const { data } = await purgeClosetUser(username);
      deleted = data.state === "PURGED";
      message(
        deleted
          ? "账号已删除，图片在后台陆续删除"
          : "还有任务在跑，跑完后会自动删除",
        { type: deleted ? "success" : "warning" }
      );
    } else message("账号已注销，15 天后删除", { type: "success" });
    emit("update:modelValue", false);
    emit("done", deleted);
  } catch (error) {
    if (changed) {
      message("账号已注销，但没能马上删除，可以再点一次“立即删除”", {
        type: "warning"
      });
      emit("update:modelValue", false);
      emit("done", false);
    } else errorText.value = reason(error);
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="closed ? '立即删除账号' : '注销账号'"
    width="min(480px, 94vw)"
    append-to-body
    :close-on-click-modal="false"
    :close-on-press-escape="!saving"
    :show-close="!saving"
    @update:model-value="!saving && emit('update:modelValue', $event)"
  >
    <template v-if="user">
      <p class="who">
        <b>{{ user.username }}</b>
        <span>{{ user.displayName || "未设置昵称" }}</span>
      </p>
      <el-radio-group v-if="!closed" v-model="when" class="choices">
        <el-radio value="later">
          15 天后删除
          <small>马上停用并退出全部设备，到期前你可以取消</small>
        </el-radio>
        <el-radio value="now">
          立即删除
          <small>马上删掉全部数据，不能找回</small>
        </el-radio>
      </el-radio-group>
      <p class="note">
        {{
          now
            ? "衣物、搭配、照片和其他个人数据会全部删除，不能找回。"
            : "本人不能自己登录取消，也不会收到通知。"
        }}
      </p>
      <label class="confirm"
        >输入用户名 {{ user.username }} 确认
        <el-input
          v-model="confirm"
          autocomplete="off"
          :disabled="saving"
          @keyup.enter="submit"
        />
      </label>
      <el-alert
        v-if="errorText"
        class="mt-3"
        type="error"
        :closable="false"
        :title="errorText"
      />
    </template>
    <template #footer>
      <el-button :disabled="saving" @click="emit('update:modelValue', false)"
        >取消</el-button
      >
      <el-button
        type="danger"
        :loading="saving"
        :disabled="!matches"
        @click="submit"
        >{{ now ? "永久删除" : "注销账号" }}</el-button
      >
    </template>
  </el-dialog>
</template>

<style scoped>
.who {
  display: flex;
  gap: 8px;
  align-items: baseline;
  margin-bottom: 12px;
  font-size: 16px;
}

.who span,
.note,
.choices small {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.choices {
  display: grid;
  gap: 12px;
  margin-bottom: 12px;
}

.choices :deep(.el-radio) {
  height: auto;
  margin-right: 0;
  white-space: normal;
}

.choices small {
  display: block;
  margin-top: 2px;
}

.confirm {
  display: grid;
  gap: 6px;
  margin-top: 12px;
}
</style>
