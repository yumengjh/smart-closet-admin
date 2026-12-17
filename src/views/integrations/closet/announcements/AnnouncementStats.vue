<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import type { EChartsOption } from "echarts";
import {
  getClosetAnnouncement,
  getClosetAnnouncementStats,
  PLATFORM_LABEL,
  SLOT_LABEL,
  STATE_LABEL,
  type AnnouncementStats,
  type ClosetAnnouncement
} from "@/api/closet/announcements";
import ChartView from "../insights/ChartView.vue";
import { chartPalette } from "../insights/chartOptions";
import { percent, useClosetRequest } from "../useClosetRequest";

defineOptions({ name: "ClosetAnnouncementStats" });
const props = defineProps<{ id: string }>();
const emit = defineEmits<{ back: []; edit: [id: string]; unavailable: [] }>();
const { loading, errorMessage, unavailable, run } = useClosetRequest();

const announcement = ref<ClosetAnnouncement>();
const data = ref<AnnouncementStats>();
const version = ref<number>();
const range = ref<[string, string] | null>(null);

const load = async () => {
  const ok = await run(
    () =>
      getClosetAnnouncementStats(props.id, {
        contentVersion: version.value,
        from: range.value?.[0],
        to: range.value?.[1]
      }),
    ({ data: stats }) => {
      data.value = stats;
      version.value = stats.contentVersion;
    }
  );
  if (!ok && unavailable.value) emit("unavailable");
};

const totals = computed(() => data.value?.totals);
const cells = computed(() => {
  const t = totals.value;
  if (!t) return [];
  return [
    { label: "曝光人数", value: t.impressionUsers, sub: `${t.impressions} 次` },
    {
      label: "阅读人数",
      value: t.readUsers,
      sub: `阅读率 ${percent(t.readRate)} · ${t.reads} 次`
    },
    {
      label: "点击人数",
      value: t.clickUsers,
      sub: `点击率 ${percent(t.clickRate)} · ${t.clicks} 次`
    },
    {
      label: "关闭人数",
      value: t.dismissUsers,
      sub: `关闭率 ${percent(t.dismissRate)} · ${t.dismisses} 次`
    }
  ];
});
const lineOption = computed<EChartsOption>(() => {
  const days = data.value?.daily ?? [];
  const line = (name: string, values: number[]) => ({
    name,
    type: "line" as const,
    smooth: true,
    showSymbol: days.length < 31,
    data: values
  });
  return {
    color: chartPalette,
    tooltip: { trigger: "axis" },
    legend: { bottom: 0, icon: "roundRect", itemWidth: 14, itemHeight: 4 },
    grid: { left: 12, right: 16, top: 24, bottom: 44, containLabel: true },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: days.map(item => item.day),
      axisTick: { show: false }
    },
    yAxis: { type: "value", minInterval: 1 },
    series: [
      line(
        "曝光次数",
        days.map(item => item.impressions)
      ),
      line(
        "阅读次数",
        days.map(item => item.reads)
      ),
      line(
        "点击次数",
        days.map(item => item.clicks)
      )
    ]
  };
});
const platformOption = computed<EChartsOption>(() => {
  const rows = [...(data.value?.platforms ?? [])].sort(
    (a, b) => a.impressions - b.impressions
  );
  return {
    color: chartPalette,
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    grid: { left: 12, right: 24, top: 8, bottom: 8, containLabel: true },
    xAxis: { type: "value", minInterval: 1 },
    yAxis: {
      type: "category",
      data: rows.map(item => PLATFORM_LABEL[item.platform] ?? item.platform),
      axisTick: { show: false }
    },
    series: [
      {
        name: "曝光次数",
        type: "bar",
        barMaxWidth: 22,
        data: rows.map(item => item.impressions)
      }
    ]
  };
});
const hasDaily = computed(() => (data.value?.daily.length ?? 0) > 0);
const hasPlatforms = computed(() => (data.value?.platforms.length ?? 0) > 0);

onMounted(async () => {
  try {
    announcement.value = (await getClosetAnnouncement(props.id)).data;
  } catch {
    // 标题读不到不影响看数据
  }
  await load();
});
</script>

<template>
  <el-card shadow="never">
    <template #header>
      <div class="flex flex-wrap items-center gap-3">
        <div class="mr-auto min-w-0">
          <h2 class="text-base font-semibold">
            公告数据
            <el-tag v-if="announcement" class="ml-2" effect="light">{{
              STATE_LABEL[announcement.state]
            }}</el-tag>
          </h2>
          <p class="text-xs text-[var(--el-text-color-secondary)]">
            这条公告被多少人看到、读完、点了按钮；只有汇总数字，看不到是谁。
            <template v-if="announcement">{{ announcement.title }}</template>
          </p>
        </div>
        <el-select
          v-if="data && data.versions.length > 1"
          v-model="version"
          class="!w-32"
          @change="load"
        >
          <el-option
            v-for="item in data.versions"
            :key="item"
            :label="`内容版本 ${item}`"
            :value="item"
          />
        </el-select>
        <el-date-picker
          v-model="range"
          type="daterange"
          value-format="YYYY-MM-DD"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          class="!w-64"
          @change="load"
        />
        <el-button @click="emit('back')">返回列表</el-button>
        <el-button v-if="announcement" @click="emit('edit', announcement.id)"
          >编辑</el-button
        >
        <el-button :loading="loading" @click="load">刷新</el-button>
      </div>
    </template>

    <el-alert
      v-if="errorMessage"
      :title="errorMessage"
      type="error"
      :closable="false"
      class="mb-4"
    />
    <div v-loading="loading" class="space-y-6">
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          v-for="cell in cells"
          :key="cell.label"
          class="rounded border border-[var(--el-border-color-lighter)] px-4 py-3"
        >
          <div class="text-xs text-[var(--el-text-color-secondary)]">
            {{ cell.label }}
          </div>
          <div class="text-2xl font-semibold">
            {{ cell.value.toLocaleString() }}
          </div>
          <div class="text-xs text-[var(--el-text-color-secondary)]">
            {{ cell.sub }}
          </div>
        </div>
      </div>
      <p
        v-if="totals && (totals.anonymousImpressions || totals.anonymousClicks)"
        class="text-xs text-[var(--el-text-color-secondary)]"
      >
        登录页（未登录访客）：曝光 {{ totals.anonymousImpressions }} 次，点击
        {{ totals.anonymousClicks }}
        次。人数栏显示“—”，登录页按浏览器去重，数字是约数。
      </p>

      <div>
        <h3 class="mb-2 text-sm font-semibold">按天趋势</h3>
        <ChartView v-if="hasDaily" :option="lineOption" :height="280" />
        <el-empty
          v-else
          description="这个时间范围还没有数据"
          :image-size="64"
        />
      </div>

      <div>
        <h3 class="mb-2 text-sm font-semibold">分位置</h3>
        <el-table
          :data="data?.slots ?? []"
          empty-text="还没有数据"
          size="small"
        >
          <el-table-column label="位置" min-width="130">
            <template #default="{ row }">{{
              SLOT_LABEL[row.slot as keyof typeof SLOT_LABEL] ?? row.slot
            }}</template>
          </el-table-column>
          <el-table-column prop="impressions" label="曝光次数" width="110" />
          <el-table-column label="当天人数之和" width="130">
            <template #default="{ row }">{{
              row.slot === "LOGIN" ? "—" : row.impressionUsers
            }}</template>
          </el-table-column>
          <el-table-column prop="reads" label="阅读" width="90" />
          <el-table-column prop="clicks" label="点击" width="90" />
          <el-table-column prop="dismisses" label="关闭" width="90" />
          <el-table-column label="点击率" width="100">
            <template #default="{ row }">{{ percent(row.clickRate) }}</template>
          </el-table-column>
        </el-table>
      </div>

      <div>
        <h3 class="mb-2 text-sm font-semibold">分平台（曝光次数）</h3>
        <ChartView
          v-if="hasPlatforms"
          :option="platformOption"
          :height="Math.max(120, (data?.platforms.length ?? 0) * 44 + 24)"
        />
        <el-empty v-else description="还没有数据" :image-size="64" />
      </div>

      <div class="space-y-1 text-xs text-[var(--el-text-color-secondary)]">
        <p>
          口径：曝光是公告在屏幕上露出至少一半并持续 1
          秒；阅读是打开详情，或弹窗露出满 2 秒；点击是点了按钮；关闭是点了
          ×（弹窗的“知道了”算关闭）。
          阅读率、点击率、关闭率都用人数除以曝光人数。
        </p>
        <p>
          合计人数按账号去重，同一个人换了几台设备算一个人。分位置表里的人数是各位置“当天人数”相加，同一个人在多个位置或多天出现会重复计入，所以会大于合计人数，只用来比较位置。
          测试名单阶段、管理员账号与后台预览不计入统计。
        </p>
      </div>
    </div>
  </el-card>
</template>
