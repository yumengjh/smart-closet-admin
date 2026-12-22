<script setup lang="ts">
import { ref, watch } from "vue";
import { getPlayStats, type PlayStat } from "@/api/closet/plays";
import { useClosetRequest } from "../useClosetRequest";
import { duration } from "./playLogic";

const open = defineModel<boolean>({ required: true });
const days = ref(30);
const rows = ref<PlayStat[]>([]);
const request = useClosetRequest();
const load = () =>
  request.run(
    () => getPlayStats(days.value),
    ({ data }) => {
      rows.value = data.items;
    }
  );
watch(open, value => {
  if (value) void load();
});
</script>

<template>
  <el-dialog v-model="open" title="玩法用量" width="min(96%, 680px)">
    <p class="muted">
      看哪些玩法受欢迎、花了多少。只算已结束且出过画面的使用；一次里换过几个玩法时，按各自的时间分摊。
    </p>
    <el-radio-group v-model="days" class="days" @change="load">
      <el-radio-button :value="7">近 7 天</el-radio-button>
      <el-radio-button :value="30">近 30 天</el-radio-button>
      <el-radio-button :value="90">近 90 天</el-radio-button>
    </el-radio-group>
    <el-alert
      v-if="request.unavailable.value || request.errorMessage.value"
      :title="request.errorMessage.value || '暂时连不上鱼搭，请稍后重试'"
      type="error"
      :closable="false"
    />
    <el-table
      v-loading="request.loading.value"
      :data="rows"
      row-key="playId"
      empty-text="这段时间还没有人用过"
      max-height="480"
    >
      <el-table-column prop="name" label="玩法" min-width="140" />
      <el-table-column prop="sessions" label="使用次数" sortable width="120" />
      <el-table-column prop="seconds" label="使用时长" sortable width="150">
        <template #default="{ row }">{{ duration(row.seconds) }}</template>
      </el-table-column>
      <el-table-column prop="credits" label="消耗点数" sortable width="120" />
    </el-table>
  </el-dialog>
</template>

<style scoped>
.muted {
  margin: 0;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.days {
  margin-block: 12px;
}
</style>
