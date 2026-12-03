<script setup lang="ts">
import { onMounted, ref } from "vue";
import { Icon } from "@iconify/vue";
import { ElMessage } from "element-plus";
import {
  listEta,
  recomputeEta,
  updateEta,
  type EtaKind,
  type EtaSetting
} from "@/api/closet/eta";
import { isClosetServiceUnavailable } from "@/api/closet/errors";
import { useCurrentPermissions } from "@/composables/useCurrentPermissions";
import ClosetUnavailable from "../ClosetUnavailable.vue";
import { formatTime, useClosetRequest } from "../useClosetRequest";

defineOptions({ name: "ClosetEta" });
const { can } = useCurrentPermissions();
const { loading, unavailable, errorMessage, run } = useClosetRequest();
const rows = ref<EtaSetting[]>([]);
const saving = ref(false);
const dialogOpen = ref(false);
const editing = ref<EtaSetting>();
const seconds = ref<number | undefined>();
const names: Record<EtaKind, string> = {
  RENDER_OOTD: "上身图",
  RENDER_BASELINE: "形象图",
  CREATION: "创作效果",
  REALTIME_START: "镜头试穿启动"
};
const load = () => {
  if (!can("closet:models:read")) return;
  return run(listEta, result => {
    rows.value = result.data.items;
  });
};
const source = (row: EtaSetting) =>
  row.mode === "MANUAL"
    ? "手动"
    : row.computedSeconds != null
      ? "计算"
      : "默认";
const openManual = (row: EtaSetting) => {
  editing.value = row;
  seconds.value = row.manualSeconds ?? row.effectiveSeconds;
  dialogOpen.value = true;
};
const write = async (row: EtaSetting, manualSeconds?: number) => {
  if (!can("closet:models:write") || saving.value) return;
  saving.value = true;
  try {
    await updateEta(
      row.kind,
      row.tier,
      manualSeconds === undefined
        ? { mode: "COMPUTED" }
        : { mode: "MANUAL", manualSeconds }
    );
    dialogOpen.value = false;
    ElMessage.success("等待时间已更新");
    await load();
  } catch (error) {
    if (isClosetServiceUnavailable(error)) unavailable.value = true;
    else ElMessage.error("保存失败，请重试");
  } finally {
    saving.value = false;
  }
};
const saveManual = () => {
  if (
    !editing.value ||
    seconds.value == null ||
    !Number.isInteger(seconds.value) ||
    seconds.value < 3 ||
    seconds.value > 1800
  ) {
    ElMessage.error("请输入 3～1800 的整数秒数");
    return;
  }
  void write(editing.value, seconds.value);
};
const recompute = async (row?: EtaSetting) => {
  if (!can("closet:models:write") || saving.value) return;
  saving.value = true;
  try {
    const { data } = await recomputeEta(
      row ? { kind: row.kind, tier: row.tier } : undefined
    );
    const insufficient = data.items.filter(item => item.insufficient).length;
    ElMessage.success(
      `已更新 ${data.items.length - insufficient} 项；${insufficient} 项样本不足 5 条，保留原值`
    );
    await load();
  } catch (error) {
    if (isClosetServiceUnavailable(error)) unavailable.value = true;
    else ElMessage.error("重新计算失败，请重试");
  } finally {
    saving.value = false;
  }
};
onMounted(() => void load());
</script>

<template>
  <div class="page-root space-y-4">
    <ClosetUnavailable v-if="unavailable" :loading="loading" @retry="load" />
    <el-alert
      v-else-if="errorMessage"
      :title="errorMessage"
      type="error"
      :closable="false"
    >
      <el-button link @click="load">重试</el-button>
    </el-alert>
    <el-card v-else v-loading="loading" shadow="never">
      <template #header>
        <div class="flex flex-wrap items-center gap-3">
          <div class="mr-auto">
            <h2 class="text-base font-semibold">等待时间</h2>
            <p class="text-xs text-[var(--el-text-color-secondary)]">
              用户在做张图和镜头试穿启动时会看到“预计还要约 N
              秒”的倒计时，秒数取自这里。每项可以手动填写，也可以点“重新计算”用真实耗时估算：取最近
              14 天成功记录，去掉最快和最慢各 5%
              后的中位数。不会自动计算，点了才算。样本只记种类、档位和耗时，不含用户和内容。
            </p>
          </div>
          <el-button :loading="loading" :disabled="saving" @click="load"
            >刷新</el-button
          >
          <el-button
            v-if="can('closet:models:write')"
            type="primary"
            :loading="saving"
            :disabled="loading"
            @click="recompute()"
            >重新计算全部</el-button
          >
        </div>
      </template>
      <el-table :data="rows">
        <el-table-column label="操作" min-width="150">
          <template #default="{ row }">
            {{ names[row.kind as EtaKind] }}
            <el-tooltip
              :content="
                row.kind === 'REALTIME_START'
                  ? '从用户点开始到看到第一帧画面，由浏览器上报；取消和失败不参与计算。'
                  : '从任务创建到出图成功，由服务端记录。'
              "
              placement="top"
            >
              <Icon class="ml-1 inline-block" icon="ri:information-line" />
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column label="档位" width="90"
          ><template #default="{ row }">{{
            row.tier === "STANDARD" ? "标准" : "高质量"
          }}</template></el-table-column
        >
        <el-table-column label="当前生效" min-width="120"
          ><template #default="{ row }"
            >{{ row.effectiveSeconds }} 秒
            <el-tag size="small">{{ source(row) }}</el-tag></template
          ></el-table-column
        >
        <el-table-column label="计算结果" min-width="230"
          ><template #default="{ row }"
            ><span v-if="row.computedSeconds == null">还没算过</span
            ><span v-else
              >{{ row.computedSeconds }} 秒，P80
              {{ row.computedP80Seconds ?? "—" }} 秒<br />样本
              {{ row.sampleCount ?? "—" }} 条，{{
                formatTime(row.computedAtMs)
              }}</span
            ></template
          ></el-table-column
        >
        <el-table-column label="最近 14 天" min-width="130"
          ><template #default="{ row }"
            >样本 {{ row.recentSamples }} 条<br />失败
            {{ row.recentFailures }} 条</template
          ></el-table-column
        >
        <el-table-column
          v-if="can('closet:models:write')"
          label="操作"
          min-width="215"
          ><template #default="{ row }">
            <el-button
              link
              type="primary"
              :disabled="saving || loading"
              @click="openManual(row)"
              >{{ row.mode === "MANUAL" ? "编辑" : "改为手动" }}</el-button
            >
            <el-button
              v-if="row.mode === 'MANUAL'"
              link
              type="primary"
              :disabled="saving || loading"
              @click="write(row)"
              >改回计算</el-button
            >
            <el-button
              link
              type="primary"
              :disabled="saving || loading"
              @click="recompute(row)"
              >只算这项</el-button
            >
          </template></el-table-column
        >
      </el-table>
    </el-card>
    <el-dialog
      v-model="dialogOpen"
      title="手动设置等待时间"
      width="480px"
      align-center
    >
      <p>
        填写后用户端立即按这个秒数倒计时（最多 5 分钟缓存）。范围 3～1800 秒。
      </p>
      <el-input-number
        v-model="seconds"
        class="mt-4"
        :min="3"
        :max="1800"
        :precision="0"
      />
      秒
      <template #footer
        ><el-button :disabled="saving" @click="dialogOpen = false"
          >取消</el-button
        ><el-button type="primary" :loading="saving" @click="saveManual"
          >保存</el-button
        ></template
      >
    </el-dialog>
  </div>
</template>
