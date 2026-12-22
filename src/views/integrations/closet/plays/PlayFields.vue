<script setup lang="ts">
import type { PlayCategory } from "@/api/closet/plays";
import type { PlayForm } from "./playLogic";

defineProps<{ categories: PlayCategory[] }>();
const form = defineModel<PlayForm>({ required: true });
</script>

<template>
  <el-form-item label="名称（用户看到的）">
    <el-input v-model="form.name" maxlength="16" show-word-limit />
  </el-form-item>
  <el-form-item label="分类">
    <el-select v-model="form.category" placeholder="选择分类">
      <el-option
        v-for="item in categories"
        :key="item.key"
        :label="item.enabled ? item.name : `${item.name}（已停用）`"
        :value="item.key"
      />
    </el-select>
  </el-form-item>
  <el-form-item label="提示词（发给模型，用户看不到）">
    <el-input
      v-model="form.prompt"
      type="textarea"
      :autosize="{ minRows: 4, maxRows: 10 }"
      maxlength="500"
      show-word-limit
    />
    <p class="help">
      不写脱衣、暴露和性暗示，不模仿明星或他人，不用有版权的角色，不扮未成年人。
    </p>
  </el-form-item>
  <el-form-item label="给用户的提示（可不填）">
    <el-input
      v-model="form.hint"
      maxlength="60"
      show-word-limit
      placeholder="例如：把手举到胸前"
    />
  </el-form-item>
  <el-form-item label="贴回原脸">
    <el-switch v-model="form.restoreFace" aria-label="贴回原脸" />
    <p class="help">
      把用户自己的脸贴回画面，不容易变脸；额头或脸边出现黑影时，可以关掉再试。
    </p>
  </el-form-item>
  <el-form-item label="参考本人照片">
    <el-switch v-model="form.selfPhoto" aria-label="参考本人照片" />
    <p class="help">
      开始前先给用户拍一张照片给模型参考，更像本人；照片 1 小时后过期。
    </p>
  </el-form-item>
</template>

<style scoped>
.help {
  width: 100%;
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}
</style>
