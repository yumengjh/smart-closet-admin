<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  addGuestBlock,
  DEVICE_LABEL,
  deleteGuestBlock,
  getGuestBlocks,
  getGuestIps,
  getGuestSettings,
  getGuestVisitorEvents,
  getGuestVisitors,
  type GuestBlock,
  type GuestIp,
  type GuestVisitor,
  type GuestVisitorEvent
} from "@/api/closet/guest";
import { useCurrentPermissions } from "@/composables/useCurrentPermissions";
import ClosetUnavailable from "../ClosetUnavailable.vue";
import { formatTime, useClosetRequest } from "../useClosetRequest";
import { message } from "@/utils/message";
import { EVENT_LABEL, failureMessage } from "./guestErrors";

defineOptions({ name: "ClosetGuestVisits" });
const { can } = useCurrentPermissions();
const writable = computed(() => can("closet:guest:write"));
const { loading, unavailable, errorMessage, run } = useClosetRequest();
const retentionDays = ref(30);

// 访客
const visitors = ref<GuestVisitor[]>([]);
const visitorTotal = ref(0);
const visitorPage = ref(1);
const visitorSize = ref(50);
const ipFilter = ref("");
const loadVisitors = () =>
  run(
    () =>
      getGuestVisitors({
        page: visitorPage.value,
        size: visitorSize.value,
        ip: ipFilter.value.trim() || undefined
      }),
    ({ data }) => {
      visitors.value = data.items;
      visitorTotal.value = data.total;
    }
  );
const searchVisitors = () => {
  visitorPage.value = 1;
  void loadVisitors();
};
const timelineOpen = ref(false);
const timelineVisitor = ref<GuestVisitor>();
const timeline = ref<GuestVisitorEvent[]>([]);
const timelineLoading = ref(false);
const openTimeline = async (row: GuestVisitor) => {
  timelineVisitor.value = row;
  timeline.value = [];
  timelineOpen.value = true;
  timelineLoading.value = true;
  try {
    timeline.value = (await getGuestVisitorEvents(row.visitorId)).data.items;
  } catch (error) {
    message(failureMessage(error, "读取失败，请稍后重试"), { type: "error" });
  } finally {
    timelineLoading.value = false;
  }
};
const propsText = (props: Record<string, unknown> | null) =>
  props && Object.keys(props).length
    ? Object.entries(props)
        .map(([key, value]) => `${key}=${String(value)}`)
        .join("，")
    : "";

// IP 排行
const ips = ref<GuestIp[]>([]);
const ipTotal = ref(0);
const ipPage = ref(1);
const ipSize = ref(50);
const ipDays = ref(7);
const ipSort = ref<"requests" | "limited">("requests");
const loadIps = () =>
  run(
    () =>
      getGuestIps({
        days: ipDays.value,
        sort: ipSort.value,
        page: ipPage.value,
        size: ipSize.value
      }),
    ({ data }) => {
      ips.value = data.items;
      ipTotal.value = data.total;
    }
  );
const searchIps = () => {
  ipPage.value = 1;
  void loadIps();
};

// 封禁
const blocks = ref<GuestBlock[]>([]);
const loadBlocks = () =>
  run(getGuestBlocks, ({ data }) => (blocks.value = data.items));
const blockOpen = ref(false);
const blockSaving = ref(false);
const blockForm = reactive<{
  cidr: string;
  reason: string;
  expires: string | number | null;
}>({
  cidr: "",
  reason: "",
  expires: null
});
const openBlock = (cidr = "") => {
  blockForm.cidr = cidr;
  blockForm.reason = "";
  blockForm.expires = null;
  blockOpen.value = true;
};
const blockValid = computed(
  () =>
    /^[0-9a-fA-F:.]+(\/[0-9]{1,3})?$/.test(blockForm.cidr.trim()) &&
    blockForm.reason.trim().length >= 1 &&
    blockForm.reason.trim().length <= 200
);
const submitBlock = async () => {
  if (!blockValid.value) return;
  blockSaving.value = true;
  try {
    await addGuestBlock({
      cidr: blockForm.cidr.trim(),
      reason: blockForm.reason.trim(),
      expiresAtMs: blockForm.expires ? Number(blockForm.expires) : null
    });
    blockOpen.value = false;
    message("已封禁", { type: "success" });
    await Promise.all([loadBlocks(), loadIps()]);
  } catch (error) {
    message(failureMessage(error, "封禁失败，请检查地址写法"), {
      type: "error"
    });
  } finally {
    blockSaving.value = false;
  }
};
const removeBlock = async (row: GuestBlock) => {
  try {
    await deleteGuestBlock(row.id);
    message("已解除封禁", { type: "success" });
    await Promise.all([loadBlocks(), loadIps()]);
  } catch (error) {
    message(failureMessage(error, "解除失败，请稍后重试"), { type: "error" });
  }
};

const loadAll = async () => {
  try {
    retentionDays.value = (await getGuestSettings()).data.rawRetentionDays;
  } catch {
    // 读不到保存天数时沿用默认的 30
  }
  await Promise.all([loadVisitors(), loadIps(), loadBlocks()]);
};
onMounted(() => void loadAll());
</script>

<template>
  <div class="space-y-6">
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
        :title="`近 ${retentionDays} 天的游客访问明细，含 IP 与浏览器信息，只用于安全防护与统计，过期自动删除。频繁请求的 IP 可以在这里封禁。`"
      />

      <section class="space-y-2">
        <div class="flex flex-wrap items-center gap-3">
          <h3 class="mr-auto text-sm font-semibold">访客</h3>
          <el-input
            v-model="ipFilter"
            class="!w-56"
            placeholder="按 IP 筛选"
            clearable
            @keyup.enter="searchVisitors"
            @clear="searchVisitors"
          />
          <el-button @click="searchVisitors">查询</el-button>
        </div>
        <el-table
          v-loading="loading"
          :data="visitors"
          size="small"
          empty-text="没有访客记录"
        >
          <el-table-column label="访客" min-width="130">
            <template #default="{ row }"
              ><code>{{ row.visitorId.slice(0, 8) }}</code></template
            >
          </el-table-column>
          <el-table-column label="首次 / 最近访问" min-width="170">
            <template #default="{ row }">
              <div>{{ formatTime(row.firstSeenAtMs) }}</div>
              <div class="text-xs text-[var(--el-text-color-secondary)]">
                {{ formatTime(row.lastSeenAtMs) }}
              </div>
            </template>
          </el-table-column>
          <el-table-column label="IP（首次 / 最近）" min-width="160">
            <template #default="{ row }">
              <div>{{ row.firstIp || "—" }}</div>
              <div class="text-xs text-[var(--el-text-color-secondary)]">
                {{ row.lastIp || "—" }}
              </div>
            </template>
          </el-table-column>
          <el-table-column label="设备" min-width="150">
            <template #default="{ row }">
              <div>{{ DEVICE_LABEL[row.device] ?? row.device }}</div>
              <div
                class="text-xs text-[var(--el-text-color-secondary)]"
                :title="row.userAgent || ''"
              >
                {{ [row.os, row.browser].filter(Boolean).join(" · ") || "—" }}
              </div>
            </template>
          </el-table-column>
          <el-table-column label="来源 / 落地页" min-width="150">
            <template #default="{ row }">
              <div>{{ row.referrerHost || "直接打开" }}</div>
              <div class="text-xs text-[var(--el-text-color-secondary)]">
                {{ row.landing || "—" }}
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="events" label="事件数" width="80" />
          <el-table-column label="转移" width="100">
            <template #default="{ row }">
              <el-tag v-if="row.transferredAtMs" type="success" effect="light"
                >已转移</el-tag
              >
              <span v-else>—</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="90" fixed="right">
            <template #default="{ row }"
              ><el-button link type="primary" @click="openTimeline(row)"
                >时间线</el-button
              ></template
            >
          </el-table-column>
        </el-table>
        <el-pagination
          v-model:current-page="visitorPage"
          v-model:page-size="visitorSize"
          :total="visitorTotal"
          :page-sizes="[20, 50, 100, 200]"
          layout="total, sizes, prev, pager, next"
          background
          @current-change="loadVisitors"
          @size-change="searchVisitors"
        />
      </section>

      <section class="space-y-2">
        <div class="flex flex-wrap items-center gap-3">
          <h3 class="mr-auto text-sm font-semibold">IP 排行</h3>
          <el-select v-model="ipDays" class="!w-28" @change="searchIps">
            <el-option
              v-for="n in [1, 7, 30]"
              :key="n"
              :label="`近 ${n} 天`"
              :value="n"
            />
          </el-select>
          <el-radio-group v-model="ipSort" @change="searchIps">
            <el-radio-button value="requests">按请求量</el-radio-button>
            <el-radio-button value="limited">按被限流次数</el-radio-button>
          </el-radio-group>
        </div>
        <el-table :data="ips" size="small" empty-text="没有记录">
          <el-table-column prop="ip" label="IP" min-width="160" />
          <el-table-column prop="requests" label="请求" width="90" />
          <el-table-column prop="limited" label="被限流" width="90" />
          <el-table-column prop="tries" label="试搭" width="80" />
          <el-table-column prop="visitors" label="访客数" width="90" />
          <el-table-column label="最近出现" min-width="160">
            <template #default="{ row }">{{
              formatTime(row.lastSeenAtMs)
            }}</template>
          </el-table-column>
          <el-table-column label="操作" width="110">
            <template #default="{ row }">
              <el-tag v-if="row.blocked" type="danger" effect="light"
                >已封禁</el-tag
              >
              <el-button
                v-else
                link
                type="danger"
                :disabled="!writable"
                @click="openBlock(row.ip)"
                >封禁</el-button
              >
            </template>
          </el-table-column>
        </el-table>
        <el-pagination
          v-model:current-page="ipPage"
          v-model:page-size="ipSize"
          :total="ipTotal"
          :page-sizes="[20, 50, 100, 200]"
          layout="total, sizes, prev, pager, next"
          background
          @current-change="loadIps"
          @size-change="searchIps"
        />
      </section>

      <section class="space-y-2">
        <div class="flex flex-wrap items-center gap-3">
          <div class="mr-auto">
            <h3 class="text-sm font-semibold">封禁名单</h3>
            <p class="text-xs text-[var(--el-text-color-secondary)]">
              被封的地址打开鱼搭游客页面会提示“访问太频繁”；到期自动解除。
            </p>
          </div>
          <el-button type="primary" :disabled="!writable" @click="openBlock()"
            >新增封禁</el-button
          >
        </div>
        <el-table :data="blocks" size="small" empty-text="没有封禁">
          <el-table-column prop="cidr" label="IP 或网段" min-width="170" />
          <el-table-column prop="reason" label="原因" min-width="200" />
          <el-table-column label="到期" min-width="160">
            <template #default="{ row }">{{
              row.expiresAtMs ? formatTime(row.expiresAtMs) : "不过期"
            }}</template>
          </el-table-column>
          <el-table-column label="创建" min-width="190">
            <template #default="{ row }"
              >{{ formatTime(row.createdAtMs) }} ·
              {{ row.createdBy || "—" }}</template
            >
          </el-table-column>
          <el-table-column label="操作" width="100">
            <template #default="{ row }">
              <el-popconfirm
                title="解除后这个地址马上可以再次访问。"
                confirm-button-text="解除"
                cancel-button-text="取消"
                @confirm="removeBlock(row)"
              >
                <template #reference
                  ><el-button link type="danger" :disabled="!writable"
                    >解除</el-button
                  ></template
                >
              </el-popconfirm>
            </template>
          </el-table-column>
        </el-table>
      </section>
    </template>

    <el-drawer
      v-model="timelineOpen"
      size="460px"
      append-to-body
      :title="`访客 ${timelineVisitor?.visitorId.slice(0, 8) ?? ''} 的时间线`"
    >
      <p class="mb-3 text-xs text-[var(--el-text-color-secondary)]">
        最多显示最近 500 条，最新的在最上面。
      </p>
      <div v-loading="timelineLoading">
        <el-empty
          v-if="!timelineLoading && !timeline.length"
          description="没有事件"
          :image-size="64"
        />
        <el-timeline v-else>
          <el-timeline-item
            v-for="(event, index) in timeline"
            :key="index"
            :timestamp="formatTime(event.atMs)"
            placement="top"
          >
            <div class="text-sm">
              {{ EVENT_LABEL[event.name] ?? event.name
              }}<span
                v-if="event.route"
                class="ml-2 text-xs text-[var(--el-text-color-secondary)]"
                >{{ event.route }}</span
              >
            </div>
            <div
              v-if="propsText(event.props) || event.ip"
              class="text-xs text-[var(--el-text-color-secondary)]"
            >
              {{
                [propsText(event.props), event.ip].filter(Boolean).join(" · ")
              }}
            </div>
          </el-timeline-item>
        </el-timeline>
      </div>
    </el-drawer>

    <el-dialog v-model="blockOpen" title="封禁 IP" width="460px" append-to-body>
      <el-form label-width="80px" @submit.prevent>
        <el-form-item label="IP 或网段"
          ><el-input
            v-model="blockForm.cidr"
            placeholder="1.2.3.4 或 1.2.3.0/24，也可以写 IPv6"
            maxlength="64"
        /></el-form-item>
        <el-form-item label="原因"
          ><el-input
            v-model="blockForm.reason"
            maxlength="200"
            show-word-limit
            placeholder="1～200 字，只给管理员看"
        /></el-form-item>
        <el-form-item label="到期时间">
          <el-date-picker
            v-model="blockForm.expires"
            type="datetime"
            value-format="x"
            placeholder="不选就是一直封"
            class="!w-full"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="blockOpen = false">取消</el-button>
        <el-button
          type="primary"
          :loading="blockSaving"
          :disabled="!blockValid"
          @click="submitBlock"
          >封禁</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>
