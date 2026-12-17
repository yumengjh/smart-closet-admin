<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import {
  FREQUENCY_LABEL,
  getClosetAnnouncementSlots,
  putClosetAnnouncementSlot,
  SLOT_LABEL,
  SLOT_MAX_EDITABLE,
  SLOT_ORDER,
  SLOT_WHERE,
  type AnnouncementFrequency,
  type AnnouncementSlot,
  type AnnouncementSlotSetting
} from "@/api/closet/announcements";
import { isClosetServiceUnavailable } from "@/api/closet/errors";
import { useCurrentPermissions } from "@/composables/useCurrentPermissions";
import { message } from "@/utils/message";
import { useClosetRequest } from "../useClosetRequest";

defineOptions({ name: "ClosetAnnouncementSlots" });
const emit = defineEmits<{ back: []; unavailable: [] }>();
const { can } = useCurrentPermissions();
const writable = computed(() => can("closet:announcement:write"));
const { loading, unavailable, errorMessage, run } = useClosetRequest();

type Draft = {
  enabled: boolean;
  maxItems: number;
  defaultFrequency: AnnouncementFrequency;
  note: string;
};
const frequencies = Object.keys(FREQUENCY_LABEL) as AnnouncementFrequency[];
const items = ref<AnnouncementSlotSetting[]>([]);
const drafts = reactive<Partial<Record<AnnouncementSlot, Draft>>>({});
const saving = ref<AnnouncementSlot>();
const hot = ref<AnnouncementSlot>();

const apply = (list: AnnouncementSlotSetting[]) => {
  items.value = SLOT_ORDER.map(slot =>
    list.find(item => item.slot === slot)
  ).filter((item): item is AnnouncementSlotSetting => !!item);
  for (const item of items.value)
    drafts[item.slot] = {
      enabled: item.enabled,
      maxItems: item.maxItems,
      defaultFrequency: item.defaultFrequency,
      note: item.note ?? ""
    };
};
const load = async () => {
  const ok = await run(
    () => getClosetAnnouncementSlots(),
    ({ data }) => apply(data.items)
  );
  if (!ok && unavailable.value) emit("unavailable");
};
const changed = (item: AnnouncementSlotSetting) => {
  const draft = drafts[item.slot];
  return (
    !!draft &&
    (draft.enabled !== item.enabled ||
      draft.maxItems !== item.maxItems ||
      draft.defaultFrequency !== item.defaultFrequency ||
      draft.note.trim() !== (item.note ?? ""))
  );
};
const save = async (item: AnnouncementSlotSetting) => {
  const draft = drafts[item.slot];
  if (!draft || saving.value || !writable.value) return;
  saving.value = item.slot;
  try {
    const { data } = await putClosetAnnouncementSlot(item.slot, {
      revision: item.revision,
      enabled: draft.enabled,
      maxItems: draft.maxItems,
      defaultFrequency: draft.defaultFrequency,
      note: draft.note.trim()
    });
    apply(
      items.value.map(row =>
        row.slot === item.slot ? { ...row, ...data } : row
      )
    );
    message(`${SLOT_LABEL[item.slot]}已保存`, { type: "success" });
  } catch (error) {
    if (isClosetServiceUnavailable(error)) return emit("unavailable");
    const response = (
      error as { response?: { status?: number; data?: { message?: string } } }
    )?.response;
    message(response?.data?.message || "保存失败，请刷新后重试", {
      type: response?.status === 409 ? "warning" : "error"
    });
    if (response?.status === 409) await load();
  } finally {
    saving.value = undefined;
  }
};
const number = (slot: AnnouncementSlot) => SLOT_ORDER.indexOf(slot) + 1;
onMounted(load);
</script>

<template>
  <el-card v-loading="loading" shadow="never">
    <template #header>
      <div class="flex flex-wrap items-center gap-3">
        <div class="mr-auto">
          <h2 class="text-base font-semibold">位置管理</h2>
          <p class="text-xs text-[var(--el-text-color-secondary)]">
            公告能出现在鱼搭的哪些地方。关掉一个位置，所有公告都不在那里出现。新增位置需要改鱼搭前端。
          </p>
        </div>
        <el-button @click="emit('back')">返回公告列表</el-button>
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

    <div class="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <div class="flex flex-wrap justify-center gap-4 lg:self-start">
        <div class="mini">
          <div class="mini-caption">“今天”页</div>
          <div class="mini-screen">
            <div class="zone zone-top" :class="{ hot: hot === 'TOP_BAR' }">
              <b>{{ number("TOP_BAR") }}</b> 顶部条
            </div>
            <div class="mini-head">
              今天
              <span class="bell" :class="{ hot: hot === 'INBOX' }"
                ><b>{{ number("INBOX") }}</b></span
              >
            </div>
            <div class="zone" :class="{ hot: hot === 'TODAY_BANNER' }">
              <b>{{ number("TODAY_BANNER") }}</b> 横幅
            </div>
            <div class="block" />
            <div class="block short" />
            <div class="zone zone-popup" :class="{ hot: hot === 'POPUP' }">
              <b>{{ number("POPUP") }}</b> 打开弹窗
            </div>
          </div>
        </div>
        <div class="mini">
          <div class="mini-caption">试穿页</div>
          <div class="mini-screen">
            <div class="mini-head">试穿</div>
            <div class="zone" :class="{ hot: hot === 'TRY_BANNER' }">
              <b>{{ number("TRY_BANNER") }}</b> 横幅
            </div>
            <div class="block" />
          </div>
        </div>
        <div class="mini">
          <div class="mini-caption">登录页</div>
          <div class="mini-screen">
            <div class="mini-head">登录鱼搭</div>
            <div class="field" />
            <div class="field" />
            <div class="zone" :class="{ hot: hot === 'LOGIN' }">
              <b>{{ number("LOGIN") }}</b> 小卡片
            </div>
          </div>
        </div>
        <p
          class="w-full text-center text-xs text-[var(--el-text-color-secondary)]"
        >
          ⑥ 消息中心：铃铛里的“公告”分组、“我的 → 公告”与公告列表页
        </p>
      </div>

      <div class="grid gap-4 xl:grid-cols-2">
        <el-card
          v-for="item in items"
          :key="item.slot"
          shadow="never"
          @mouseenter="hot = item.slot"
          @mouseleave="hot = undefined"
        >
          <template #header>
            <div class="flex items-center gap-2">
              <span class="badge">{{ number(item.slot) }}</span>
              <span class="mr-auto font-medium">{{
                SLOT_LABEL[item.slot]
              }}</span>
              <el-tag :type="item.liveCount ? 'success' : 'info'" effect="light"
                >进行中 {{ item.liveCount }} 条</el-tag
              >
            </div>
          </template>
          <p class="mb-3 text-xs text-[var(--el-text-color-secondary)]">
            {{ SLOT_WHERE[item.slot] }}
          </p>
          <el-form
            v-if="drafts[item.slot]"
            label-position="left"
            label-width="104px"
            :disabled="!writable || saving === item.slot"
          >
            <el-form-item label="开关">
              <el-switch v-model="drafts[item.slot]!.enabled" />
              <span
                class="ml-2 text-xs text-[var(--el-text-color-secondary)]"
                >{{
                  drafts[item.slot]!.enabled ? "开启" : "关闭后这里什么都不显示"
                }}</span
              >
            </el-form-item>
            <el-form-item label="每次最多显示">
              <el-input-number
                v-if="SLOT_MAX_EDITABLE.includes(item.slot)"
                v-model="drafts[item.slot]!.maxItems"
                :min="1"
                :max="3"
                size="small"
              />
              <span v-else class="text-sm">{{
                item.slot === "INBOX" ? "不限" : "固定 1 条"
              }}</span>
            </el-form-item>
            <el-form-item label="默认频率">
              <el-select
                v-if="item.slot !== 'INBOX'"
                v-model="drafts[item.slot]!.defaultFrequency"
                class="!w-44"
                size="small"
              >
                <el-option
                  v-for="frequency in frequencies"
                  :key="frequency"
                  :label="FREQUENCY_LABEL[frequency]"
                  :value="frequency"
                />
              </el-select>
              <span v-else class="text-sm">不适用，一直在列表里直到下线</span>
            </el-form-item>
            <el-form-item label="备注（只给后台看）">
              <el-input
                v-model="drafts[item.slot]!.note"
                maxlength="200"
                show-word-limit
              />
            </el-form-item>
          </el-form>
          <div v-if="writable" class="flex justify-end">
            <el-button
              type="primary"
              size="small"
              :loading="saving === item.slot"
              :disabled="!changed(item)"
              @click="save(item)"
              >保存</el-button
            >
          </div>
        </el-card>
      </div>
    </div>
  </el-card>
</template>

<style scoped>
.mini {
  width: 150px;
}

.mini-caption {
  margin-bottom: 6px;
  font-size: 12px;
  text-align: center;
  color: var(--el-text-color-secondary);
}

.mini-screen {
  position: relative;
  box-sizing: border-box;
  min-height: 250px;
  padding: 10px 8px;
  font-size: 11px;
  background: var(--el-bg-color);
  border: 4px solid var(--el-text-color-primary);
  border-radius: 18px;
}

.mini-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 0 6px;
  font-weight: 600;
}

.zone {
  padding: 4px 6px;
  margin-bottom: 6px;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  border: 1px dashed var(--el-color-primary);
  border-radius: 6px;
}

.zone-top {
  margin: -2px -4px 6px;
}

.zone-popup {
  position: absolute;
  right: 14px;
  bottom: 24px;
  left: 14px;
  text-align: center;
  background: var(--el-color-warning-light-9);
  border-color: var(--el-color-warning);
}

.zone.hot,
.bell.hot {
  color: #fff;
  background: var(--el-color-primary);
}

.zone b,
.bell b,
.badge {
  display: inline-block;
  min-width: 16px;
  font-size: 11px;
  line-height: 16px;
  text-align: center;
  color: #fff;
  background: var(--el-color-primary);
  border-radius: 8px;
}

.zone.hot b {
  color: var(--el-color-primary);
  background: #fff;
}

.badge {
  min-width: 20px;
  line-height: 20px;
  border-radius: 10px;
}

.bell {
  padding: 0 2px;
  border-radius: 8px;
}

.block {
  height: 54px;
  margin-bottom: 6px;
  background: var(--el-fill-color);
  border-radius: 6px;
}

.block.short {
  height: 34px;
}

.field {
  height: 22px;
  margin-bottom: 6px;
  background: var(--el-fill-color);
  border-radius: 6px;
}
</style>
