<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessageBox } from "element-plus";
import {
  deleteClosetAnnouncement,
  getClosetAnnouncements,
  LEVEL_LABEL,
  SLOT_LABEL,
  SLOT_ORDER,
  STATE_LABEL,
  withdrawClosetAnnouncement,
  type AnnouncementLevel,
  type AnnouncementSlot,
  type AnnouncementState,
  type ClosetAnnouncement
} from "@/api/closet/announcements";
import { isClosetServiceUnavailable } from "@/api/closet/errors";
import { useCurrentPermissions } from "@/composables/useCurrentPermissions";
import { message } from "@/utils/message";
import ClosetUnavailable from "../ClosetUnavailable.vue";
import { percent, useClosetRequest } from "../useClosetRequest";
import { formatShanghai } from "./shanghai";
import AnnouncementEditor from "./AnnouncementEditor.vue";
import AnnouncementSlots from "./AnnouncementSlots.vue";
import AnnouncementStats from "./AnnouncementStats.vue";

defineOptions({ name: "ClosetAnnouncements" });
const { can } = useCurrentPermissions();
const writable = computed(() => can("closet:announcement:write"));
const publishable = computed(() => can("closet:announcement:publish"));
const { loading, unavailable, errorMessage, run } = useClosetRequest();

type View = "list" | "slots" | "edit" | "stats";
const view = ref<View>("list");
const targetId = ref<string>();
const editorKey = ref(0);
const open = (next: View, id?: string) => {
  targetId.value = id;
  view.value = next;
  if (next === "edit") editorKey.value++;
  if (next === "list") void load();
};
const markUnavailable = () => {
  unavailable.value = true;
};

type Tab = AnnouncementState | "ALL";
const states = Object.keys(STATE_LABEL) as AnnouncementState[];
const tab = ref<Tab>("ALL");
const filters = reactive<{
  level?: AnnouncementLevel;
  slot?: AnnouncementSlot;
  q: string;
}>({ q: "" });
const rows = ref<ClosetAnnouncement[]>([]);
const counts = ref<Record<AnnouncementState, number>>({
  DRAFT: 0,
  TESTING: 0,
  SCHEDULED: 0,
  LIVE: 0,
  ENDED: 0,
  WITHDRAWN: 0
});
const total = ref(0);
const page = ref(1);
const size = ref(20);
const allCount = computed(() =>
  states.reduce((sum, state) => sum + (counts.value[state] ?? 0), 0)
);

const load = () =>
  run(
    () =>
      getClosetAnnouncements({
        page: page.value - 1,
        size: size.value,
        state: tab.value === "ALL" ? undefined : tab.value,
        level: filters.level || undefined,
        slot: filters.slot || undefined,
        q: filters.q.trim() || undefined
      }),
    ({ data }) => {
      rows.value = data.items;
      total.value = data.totalElements;
      counts.value = { ...counts.value, ...data.counts };
    }
  );
const search = () => {
  page.value = 1;
  void load();
};
const changePage = (value: number) => {
  page.value = value;
  void load();
};
const changeSize = (value: number) => {
  size.value = value;
  page.value = 1;
  void load();
};

const stateType = (state: AnnouncementState) =>
  state === "LIVE"
    ? "success"
    : state === "TESTING" || state === "SCHEDULED"
      ? "warning"
      : "info";
const live = (row: ClosetAnnouncement) =>
  row.state === "LIVE" || row.state === "SCHEDULED";

const failed = (error: unknown, fallback: string) => {
  if (isClosetServiceUnavailable(error)) {
    unavailable.value = true;
    return;
  }
  const response = (
    error as { response?: { status?: number; data?: { message?: string } } }
  )?.response;
  message(response?.data?.message || fallback, {
    type: response?.status === 409 ? "warning" : "error"
  });
  if (response?.status === 409 || response?.status === 404) void load();
};

const withdrawing = ref<ClosetAnnouncement>();
const removeFromInbox = ref(false);
const busy = ref(false);
const askWithdraw = (row: ClosetAnnouncement) => {
  withdrawing.value = row;
  removeFromInbox.value = false;
};
const withdraw = async () => {
  const row = withdrawing.value;
  if (!row || busy.value) return;
  busy.value = true;
  try {
    await withdrawClosetAnnouncement(
      row.id,
      row.revision,
      removeFromInbox.value
    );
    message("已撤下，所有位置立即不再显示", { type: "success" });
    withdrawing.value = undefined;
    await load();
  } catch (error) {
    withdrawing.value = undefined;
    failed(error, "撤下失败，请刷新后重试");
  } finally {
    busy.value = false;
  }
};
const remove = async (row: ClosetAnnouncement) => {
  try {
    await ElMessageBox.confirm(
      "删除后无法恢复，这条公告的阅读与曝光统计也会一起删除。想保留数据可以改为“撤下”。",
      "删除这条公告",
      { type: "warning", confirmButtonText: "删除", cancelButtonText: "取消" }
    );
  } catch {
    return;
  }
  try {
    await deleteClosetAnnouncement(row.id);
    message("已删除", { type: "success" });
    await load();
  } catch (error) {
    failed(error, "删除失败，请刷新后重试");
  }
};

onMounted(() => void load());
</script>

<template>
  <div class="page-root space-y-4">
    <ClosetUnavailable
      v-if="unavailable"
      :loading="loading"
      @retry="
        unavailable = false;
        open('list');
      "
    />
    <template v-else>
      <AnnouncementEditor
        v-if="view === 'edit'"
        :id="targetId"
        :key="editorKey"
        @back="open('list')"
        @stats="id => open('stats', id)"
        @unavailable="markUnavailable"
      />
      <AnnouncementStats
        v-else-if="view === 'stats' && targetId"
        :id="targetId"
        @back="open('list')"
        @edit="id => open('edit', id)"
        @unavailable="markUnavailable"
      />
      <AnnouncementSlots
        v-else-if="view === 'slots'"
        @back="open('list')"
        @unavailable="markUnavailable"
      />

      <el-alert
        v-if="view === 'list' && errorMessage"
        :title="errorMessage"
        type="error"
        :closable="false"
        ><el-button link @click="load">重试</el-button></el-alert
      >
      <el-card v-else-if="view === 'list'" shadow="never">
        <template #header>
          <div class="flex flex-wrap items-center gap-3">
            <div class="mr-auto">
              <h2 class="text-base font-semibold">公告管理</h2>
              <p class="text-xs text-[var(--el-text-color-secondary)]">
                给鱼搭用户发通知。先发给测试名单看效果，再正式发布；结束时间到了自动下线。
              </p>
            </div>
            <el-button @click="open('slots')">位置管理</el-button>
            <el-button :loading="loading" @click="load">刷新</el-button>
            <el-button v-if="writable" type="primary" @click="open('edit')"
              >新建公告</el-button
            >
          </div>
        </template>

        <div class="mb-4 flex flex-wrap items-center gap-3">
          <el-radio-group v-model="tab" @change="search">
            <el-radio-button value="ALL">全部 {{ allCount }}</el-radio-button>
            <el-radio-button v-for="state in states" :key="state" :value="state"
              >{{ STATE_LABEL[state] }} {{ counts[state] }}</el-radio-button
            >
          </el-radio-group>
          <el-select
            v-model="filters.level"
            class="!w-32"
            placeholder="级别"
            clearable
            @change="search"
          >
            <el-option
              v-for="(label, value) in LEVEL_LABEL"
              :key="value"
              :label="label"
              :value="value"
            />
          </el-select>
          <el-select
            v-model="filters.slot"
            class="!w-40"
            placeholder="位置"
            clearable
            @change="search"
          >
            <el-option
              v-for="slot in SLOT_ORDER"
              :key="slot"
              :label="SLOT_LABEL[slot]"
              :value="slot"
            />
          </el-select>
          <el-input
            v-model="filters.q"
            class="!w-56"
            placeholder="搜标题"
            clearable
            @keyup.enter="search"
            @clear="search"
          />
        </div>

        <el-table
          v-loading="loading"
          :data="rows"
          row-key="id"
          empty-text="没有符合条件的公告"
        >
          <el-table-column label="标题" min-width="200">
            <template #default="{ row }">
              <div class="font-medium">{{ row.title }}</div>
              <div
                v-if="row.createdBy"
                class="text-xs text-[var(--el-text-color-secondary)]"
              >
                {{ row.createdBy }}
              </div>
            </template>
          </el-table-column>
          <el-table-column label="级别" width="90">
            <template #default="{ row }">
              <el-tag
                :type="row.level === 'IMPORTANT' ? 'warning' : 'info'"
                effect="plain"
                >{{ LEVEL_LABEL[row.level as AnnouncementLevel] }}</el-tag
              >
            </template>
          </el-table-column>
          <el-table-column label="位置" min-width="170">
            <template #default="{ row }">
              <div class="flex flex-wrap gap-1">
                <el-tag
                  v-for="placement in row.placements"
                  :key="placement.slot"
                  size="small"
                  effect="plain"
                  >{{ SLOT_LABEL[placement.slot as AnnouncementSlot] }}</el-tag
                >
              </div>
            </template>
          </el-table-column>
          <el-table-column label="时间（上海时间）" width="170">
            <template #default="{ row }">
              <div class="text-xs">{{ formatShanghai(row.startsAtMs) }}</div>
              <div class="text-xs text-[var(--el-text-color-secondary)]">
                至 {{ formatShanghai(row.endsAtMs) }}
              </div>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="stateType(row.state)" effect="light">{{
                STATE_LABEL[row.state as AnnouncementState]
              }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="曝光人数" width="90" align="right">
            <template #default="{ row }">{{
              row.stats ? row.stats.impressionUsers : "—"
            }}</template>
          </el-table-column>
          <el-table-column label="阅读率" width="80" align="right">
            <template #default="{ row }">{{
              percent(row.stats?.readRate)
            }}</template>
          </el-table-column>
          <el-table-column label="点击率" width="80" align="right">
            <template #default="{ row }">{{
              percent(row.stats?.clickRate)
            }}</template>
          </el-table-column>
          <el-table-column label="操作" width="230" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="open('edit', row.id)">{{
                writable ? "编辑" : "查看"
              }}</el-button>
              <el-button link type="primary" @click="open('stats', row.id)"
                >数据</el-button
              >
              <el-button
                v-if="publishable && !live(row) && row.state !== 'ENDED'"
                link
                type="primary"
                @click="open('edit', row.id)"
                >去发布</el-button
              >
              <el-button
                v-if="publishable && live(row)"
                link
                type="warning"
                @click="askWithdraw(row)"
                >撤下</el-button
              >
              <el-button
                v-if="publishable"
                link
                type="danger"
                @click="remove(row)"
                >删除</el-button
              >
            </template>
          </el-table-column>
        </el-table>
        <div v-if="total > size" class="mt-4 flex justify-end">
          <el-pagination
            background
            layout="total, sizes, prev, pager, next"
            :total="total"
            :current-page="page"
            :page-size="size"
            :page-sizes="[20, 50, 100]"
            :disabled="loading"
            @current-change="changePage"
            @size-change="changeSize"
          />
        </div>
      </el-card>
    </template>

    <el-dialog
      :model-value="!!withdrawing"
      title="撤下公告"
      width="440px"
      @close="withdrawing = undefined"
    >
      <p class="text-sm">
        撤下后立即从所有位置消失，用户不会再看到；之后还可以再次发布。
      </p>
      <el-checkbox v-model="removeFromInbox" class="mt-3"
        >同时从用户的公告列表里移除</el-checkbox
      >
      <template #footer>
        <el-button :disabled="busy" @click="withdrawing = undefined"
          >取消</el-button
        >
        <el-button type="warning" :loading="busy" @click="withdraw"
          >撤下</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>
