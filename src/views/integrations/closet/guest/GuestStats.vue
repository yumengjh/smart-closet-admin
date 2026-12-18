<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import {
  DIM_LABEL,
  getGuestBreakdown,
  getGuestOverview,
  getGuestTrend,
  METRIC_LABEL,
  DEVICE_LABEL,
  type GuestDim,
  type GuestMetric,
  type GuestOverview
} from "@/api/closet/guest";
import ClosetUnavailable from "../ClosetUnavailable.vue";
import ChartView from "../insights/ChartView.vue";
import { lineChart } from "../insights/chartOptions";
import { dateRange, percent, useClosetRequest } from "../useClosetRequest";

defineOptions({ name: "ClosetGuestStats" });
const { loading, unavailable, errorMessage, run } = useClosetRequest();

const range = ref<[string, string]>(dateRange());
const overview = ref<GuestOverview>();
const metric = ref<GuestMetric>("visitors");
const days = ref(30);
const points = ref<{ date: string; value: number }[]>([]);
const dim = ref<GuestDim>("device");
const rows = ref<{ key: string; count: number }[]>([]);

const loadAll = () =>
  run(
    () =>
      Promise.all([
        getGuestOverview({ from: range.value[0], to: range.value[1] }),
        getGuestTrend({ metric: metric.value, days: days.value }),
        getGuestBreakdown({
          dim: dim.value,
          from: range.value[0],
          to: range.value[1]
        })
      ]),
    ([o, t, b]) => {
      overview.value = o.data;
      points.value = t.data.points;
      rows.value = b.data.items;
    }
  );
const loadTrend = () =>
  run(
    () => getGuestTrend({ metric: metric.value, days: days.value }),
    ({ data }) => (points.value = data.points)
  );
const loadBreakdown = () =>
  run(
    () =>
      getGuestBreakdown({
        dim: dim.value,
        from: range.value[0],
        to: range.value[1]
      }),
    ({ data }) => (rows.value = data.items)
  );
const changeRange = (value: [string, string] | null) => {
  range.value = value ?? dateRange();
  void loadAll();
};

const cells = computed(() => {
  const o = overview.value;
  if (!o) return [];
  return [
    { label: "访客", value: o.visitors.toLocaleString() },
    { label: "浏览", value: o.pageViews.toLocaleString() },
    {
      label: "试搭",
      value: o.tries.toLocaleString(),
      sub: `其中命中缓存 ${o.triesCached}`
    },
    { label: "被限流", value: o.limited.toLocaleString() },
    { label: "弹出注册面板", value: o.authPrompts.toLocaleString() },
    { label: "点注册", value: o.registerClicks.toLocaleString() },
    {
      label: "注册成功",
      value: o.registered.toLocaleString(),
      sub: `其中已转移 ${o.transferred}`
    },
    { label: "转化率", value: percent(o.conversion), sub: "注册成功 ÷ 访客" }
  ];
});
const option = computed(() =>
  lineChart(
    points.value.map(item => item.date),
    [
      {
        name: METRIC_LABEL[metric.value],
        values: points.value.map(item => item.value)
      }
    ]
  )
);
const totalCount = computed(() =>
  rows.value.reduce((sum, row) => sum + row.count, 0)
);
const keyLabel = (key: string) =>
  dim.value === "device" ? (DEVICE_LABEL[key] ?? key) : key || "（空）";

onMounted(() => void loadAll());
</script>

<template>
  <div class="space-y-4">
    <ClosetUnavailable v-if="unavailable" :loading="loading" @retry="loadAll" />
    <el-alert
      v-else-if="errorMessage"
      :title="errorMessage"
      type="error"
      :closable="false"
      ><el-button link @click="loadAll">重试</el-button></el-alert
    >
    <template v-else>
      <el-alert
        type="info"
        show-icon
        :closable="false"
        title="游客的访问与转化，按天汇总。"
      />
      <div class="flex flex-wrap items-center gap-3">
        <span class="text-sm">日期范围</span>
        <el-date-picker
          :model-value="range"
          type="daterange"
          value-format="YYYY-MM-DD"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :clearable="false"
          class="!w-64"
          @update:model-value="changeRange"
        />
        <span class="text-xs text-[var(--el-text-color-secondary)]"
          >按上海时间的自然日统计</span
        >
        <el-button class="ml-auto" :loading="loading" @click="loadAll"
          >刷新</el-button
        >
      </div>

      <div
        v-loading="loading && !overview"
        class="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <div
          v-for="cell in cells"
          :key="cell.label"
          class="rounded border border-[var(--el-border-color-lighter)] px-4 py-3"
        >
          <div class="text-xs text-[var(--el-text-color-secondary)]">
            {{ cell.label }}
          </div>
          <div class="text-2xl font-semibold">{{ cell.value }}</div>
          <div class="text-xs text-[var(--el-text-color-secondary)]">
            {{ cell.sub || " " }}
          </div>
        </div>
      </div>

      <section>
        <div class="mb-2 flex flex-wrap items-center gap-3">
          <h3 class="mr-auto text-sm font-semibold">趋势</h3>
          <el-select v-model="metric" class="!w-32" @change="loadTrend">
            <el-option
              v-for="(label, key) in METRIC_LABEL"
              :key="key"
              :label="label"
              :value="key"
            />
          </el-select>
          <el-select v-model="days" class="!w-28" @change="loadTrend">
            <el-option
              v-for="n in [7, 14, 30, 90, 180]"
              :key="n"
              :label="`近 ${n} 天`"
              :value="n"
            />
          </el-select>
        </div>
        <ChartView v-if="points.length" :option="option" :height="260" />
        <el-empty
          v-else
          description="这个时间范围还没有数据"
          :image-size="64"
        />
      </section>

      <section>
        <div class="mb-2 flex flex-wrap items-center gap-3">
          <h3 class="mr-auto text-sm font-semibold">分维度（访客数）</h3>
          <el-radio-group v-model="dim" @change="loadBreakdown">
            <el-radio-button
              v-for="(label, key) in DIM_LABEL"
              :key="key"
              :value="key"
              >{{ label }}</el-radio-button
            >
          </el-radio-group>
        </div>
        <el-table :data="rows" size="small" empty-text="这个时间范围还没有数据">
          <el-table-column :label="DIM_LABEL[dim]" min-width="220">
            <template #default="{ row }">{{ keyLabel(row.key) }}</template>
          </el-table-column>
          <el-table-column prop="count" label="数量" width="110" />
          <el-table-column label="占比" width="110">
            <template #default="{ row }">{{
              totalCount ? percent(row.count / totalCount) : "—"
            }}</template>
          </el-table-column>
        </el-table>
        <p class="mt-1 text-xs text-[var(--el-text-color-secondary)]">
          最多列出 50 项。
        </p>
      </section>
    </template>
  </div>
</template>
