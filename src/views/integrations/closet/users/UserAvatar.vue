<script setup lang="ts">
import { computed } from "vue";
import { initial } from "../accountLabels";

/** 内置头像。图由用户端 scripts/export-avatars.mjs 导出到 assets/closet-avatars；不认识的 key 显示首字。 */
const props = defineProps<{
  avatar?: string | null;
  name?: string | null;
  muted?: boolean;
}>();
const images = import.meta.glob<string>("@/assets/closet-avatars/*.svg", {
  eager: true,
  query: "?url",
  import: "default"
});
const byKey = Object.fromEntries(
  Object.entries(images).map(([path, url]) => [
    path.split("/").pop()!.replace(".svg", ""),
    url
  ])
);
const src = computed(() => (props.avatar ? byKey[props.avatar] : undefined));
</script>

<template>
  <span class="user-avatar" :class="{ muted }" aria-hidden="true">
    <img v-if="src" :src="src" alt="" />
    <template v-else>{{ initial(name) }}</template>
  </span>
</template>

<style scoped>
.user-avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  border-radius: 50%;
}

.user-avatar img {
  width: 100%;
  height: 100%;
}

.muted {
  opacity: 0.6;
  filter: grayscale(1);
}
</style>
