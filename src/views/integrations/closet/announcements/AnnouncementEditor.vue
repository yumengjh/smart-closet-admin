<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch
} from "vue";
import {
  countClosetAnnouncementAudience,
  createClosetAnnouncement,
  editClosetAnnouncement,
  FREQUENCY_LABEL,
  FREQUENCY_SHORT,
  getClosetAnnouncement,
  getClosetAnnouncementImage,
  getClosetAnnouncementSlots,
  LEVEL_LABEL,
  publishClosetAnnouncement,
  putClosetAnnouncementImage,
  removeClosetAnnouncementImage,
  SLOT_LABEL,
  SLOT_ORDER,
  SLOT_WHERE,
  STATE_LABEL,
  testClosetAnnouncement,
  type AnnouncementAudience,
  type AnnouncementFields,
  type AnnouncementFrequency,
  type AnnouncementLevel,
  type AnnouncementSlot,
  type AnnouncementSlotSetting,
  type AudienceCount,
  type ClosetAnnouncement
} from "@/api/closet/announcements";
import { isClosetServiceUnavailable } from "@/api/closet/errors";
import { useCurrentPermissions } from "@/composables/useCurrentPermissions";
import { message } from "@/utils/message";
import { formatShanghai, fromPickerDate, toPickerDate } from "./shanghai";
import AnnouncementPreview from "./AnnouncementPreview.vue";
import AudienceEditor from "./AudienceEditor.vue";

defineOptions({ name: "ClosetAnnouncementEditor" });
const props = defineProps<{ id?: string }>();
const emit = defineEmits<{
  back: [];
  stats: [id: string];
  unavailable: [];
}>();
const { can } = useCurrentPermissions();
const writable = computed(() => can("closet:announcement:write"));
const publishable = computed(() => can("closet:announcement:publish"));

const DAY = 24 * 60 * 60 * 1000;
const frequencies = Object.keys(FREQUENCY_LABEL) as AnnouncementFrequency[];
const levels = Object.keys(LEVEL_LABEL) as AnnouncementLevel[];

const current = ref<ClosetAnnouncement>();
const loading = ref(false);
const saving = ref(false);
const slotSettings = ref<AnnouncementSlotSetting[]>([]);
const form = reactive({
  title: "",
  summary: "",
  body: "",
  level: "INFO" as AnnouncementLevel,
  actionText: "",
  actionUrl: "",
  closable: true,
  weight: 0,
  range: null as [Date, Date] | null,
  placements: {} as Record<
    AnnouncementSlot,
    { on: boolean; frequency: AnnouncementFrequency }
  >,
  audience: { v: 1, all: [], testers: [] } as AnnouncementAudience,
  bump: false
});

const defaultFrequency = (slot: AnnouncementSlot): AnnouncementFrequency =>
  slotSettings.value.find(item => item.slot === slot)?.defaultFrequency ??
  (slot === "POPUP"
    ? "ONCE"
    : slot === "LOGIN"
      ? "EVERY_OPEN"
      : "UNTIL_CLOSED");
for (const slot of SLOT_ORDER)
  form.placements[slot] = { on: false, frequency: defaultFrequency(slot) };

const fill = (item: ClosetAnnouncement) => {
  current.value = item;
  form.title = item.title;
  form.summary = item.summary ?? "";
  form.body = item.body ?? "";
  form.level = item.level;
  form.actionText = item.action?.text ?? "";
  form.actionUrl = item.action?.url ?? "";
  form.closable = item.closable;
  form.weight = item.weight;
  form.range = [toPickerDate(item.startsAtMs), toPickerDate(item.endsAtMs)];
  for (const slot of SLOT_ORDER)
    form.placements[slot] = { on: false, frequency: defaultFrequency(slot) };
  for (const placement of item.placements)
    form.placements[placement.slot] = {
      on: true,
      frequency: placement.frequency ?? defaultFrequency(placement.slot)
    };
  form.audience = {
    ...item.audience,
    v: item.audience?.v ?? 1,
    all: [...(item.audience?.all ?? [])],
    testers: [...(item.audience?.testers ?? [])]
  };
  form.bump = false;
  saved.value = snapshot();
};

/** edit=true 时按 PATCH 语义：空摘要、空正文传空串清空，没有按钮传空文字加空链接清空（null 在鱼搭表示“不改”）。 */
const payload = (edit = false): AnnouncementFields => {
  const now = Date.now();
  const [start, end] = form.range ?? [
    toPickerDate(now),
    toPickerDate(now + 7 * DAY)
  ];
  return {
    title: form.title.trim(),
    summary: form.summary.trim() || (edit ? "" : null),
    body: form.body.trim() || (edit ? "" : null),
    level: form.level,
    action: form.actionText.trim()
      ? { text: form.actionText.trim(), url: form.actionUrl.trim() }
      : edit
        ? { text: "", url: "" }
        : null,
    closable: form.closable,
    weight: form.weight,
    startsAtMs: fromPickerDate(start),
    endsAtMs: fromPickerDate(end),
    placements: SLOT_ORDER.filter(slot => form.placements[slot].on).map(
      slot => ({
        slot,
        frequency: slot === "INBOX" ? null : form.placements[slot].frequency
      })
    ),
    audience: form.audience
  };
};
const snapshot = () => JSON.stringify(payload());
const saved = ref("");
const dirty = computed(() => !current.value || snapshot() !== saved.value);

const locked = computed(() => !writable.value || saving.value);
const state = computed(() => current.value?.state);
const QUIET_SLOTS: AnnouncementSlot[] = ["TOP_BAR", "LOGIN", "INBOX"];
/** 鱼搭的规则：不可关闭只允许“重要”级别，且位置只在顶部条、登录页、消息中心。 */
const canUnclose = computed(
  () =>
    form.level === "IMPORTANT" &&
    SLOT_ORDER.filter(slot => form.placements[slot].on).every(slot =>
      QUIET_SLOTS.includes(slot)
    )
);
watch(canUnclose, allowed => {
  if (!allowed) form.closable = true;
});
const isPublished = computed(() => current.value?.publishState === "PUBLISHED");

// ---- 预览 ----
const selectedSlots = computed(() =>
  SLOT_ORDER.filter(slot => form.placements[slot].on)
);
const previewSlot = ref<AnnouncementSlot>("POPUP");
watch(
  selectedSlots,
  slots => {
    if (slots.length && !slots.includes(previewSlot.value))
      previewSlot.value = slots[0];
  },
  { immediate: true }
);
const previewAction = computed(() =>
  form.actionText.trim()
    ? { text: form.actionText.trim(), url: form.actionUrl.trim() }
    : null
);

// ---- 配图 ----
const imageUrl = ref("");
const pendingImage = ref<File>();
const setImageUrl = (url: string) => {
  if (imageUrl.value.startsWith("blob:")) URL.revokeObjectURL(imageUrl.value);
  imageUrl.value = url;
};
const loadImage = async () => {
  const item = current.value;
  if (!item?.hasImage) return setImageUrl("");
  try {
    setImageUrl(URL.createObjectURL(await getClosetAnnouncementImage(item.id)));
  } catch {
    setImageUrl("");
  }
};
const pickImage = async (file: File) => {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    message("配图只支持 jpg、png、webp", { type: "warning" });
    return false;
  }
  if (file.size > 2 * 1024 * 1024) {
    message("配图不能超过 2MB", { type: "warning" });
    return false;
  }
  if (!current.value) {
    pendingImage.value = file;
    setImageUrl(URL.createObjectURL(file));
    return false;
  }
  saving.value = true;
  try {
    fill((await putClosetAnnouncementImage(current.value.id, file)).data);
    await loadImage();
    message("配图已更新", { type: "success" });
  } catch (error) {
    failed(error, "配图上传失败");
  } finally {
    saving.value = false;
  }
  return false;
};
const dropImage = async () => {
  if (!current.value) {
    pendingImage.value = undefined;
    setImageUrl("");
    return;
  }
  saving.value = true;
  try {
    fill((await removeClosetAnnouncementImage(current.value.id)).data);
    setImageUrl("");
  } catch (error) {
    failed(error, "移除配图失败");
  } finally {
    saving.value = false;
  }
};
const hasImage = computed(() => !!imageUrl.value);

// ---- 预计触达 ----
const reach = ref<AudienceCount>();
const reaching = ref(false);
let reachTimer: ReturnType<typeof setTimeout> | undefined;
const reachText = computed(() => {
  const value = reach.value;
  if (!value) return "—";
  if (value.capped || value.accounts == null) return "少于 20 人";
  return value.approximate
    ? `约 ${value.accounts} 人（平台、版本条件无法预估，已忽略）`
    : `${value.accounts} 人`;
});
const refreshReach = async () => {
  reaching.value = true;
  try {
    reach.value = (await countClosetAnnouncementAudience(form.audience)).data;
  } catch (error) {
    reach.value = undefined;
    if (isClosetServiceUnavailable(error)) emit("unavailable");
  } finally {
    reaching.value = false;
  }
};
watch(
  () => JSON.stringify(form.audience.all),
  () => {
    clearTimeout(reachTimer);
    reachTimer = setTimeout(refreshReach, 600);
  }
);

// ---- 保存与发布 ----
const failed = (error: unknown, fallback: string) => {
  if (isClosetServiceUnavailable(error)) return emit("unavailable");
  const response = (
    error as { response?: { status?: number; data?: { message?: string } } }
  )?.response;
  message(response?.data?.message || fallback, {
    type: response?.status === 409 ? "warning" : "error"
  });
  // 版本冲突：别人改过了，重新读一遍，避免覆盖
  if (response?.status === 409 && current.value) void reload();
};
const reload = async () => {
  if (!current.value) return;
  fill((await getClosetAnnouncement(current.value.id)).data);
};

const validate = () => {
  const data = payload();
  if (!data.title) return "请填写标题";
  if (data.title.length > 30) return "标题最多 30 字";
  if ((data.summary?.length ?? 0) > 60) return "摘要最多 60 字";
  if ((data.body?.length ?? 0) > 2000) return "正文最多 2000 字";
  if (data.action && data.action.text.length > 8) return "按钮文字最多 8 字";
  if (data.action && !data.action.url) return "请填写按钮链接";
  if (
    data.action &&
    !(
      (/^\/[A-Za-z0-9/_\-?=&.]{0,199}$/.test(data.action.url) &&
        !data.action.url.startsWith("//")) ||
      /^https:\/\/\S+$/.test(data.action.url)
    )
  )
    return "按钮链接只收站内路径（如 /try）或 https 链接";
  if (data.endsAtMs - data.startsAtMs > 90 * DAY)
    return "一条公告最长展示 90 天";
  if (!data.closable && !canUnclose.value)
    return "只有“重要”级别、只投放在顶部条、登录页或消息中心的公告可以设为不可关闭";
  if (data.endsAtMs <= data.startsAtMs) return "结束时间要晚于开始时间";
  return "";
};
/** 保存当前表单；新公告先创建，再补传暂存的配图。 */
const save = async (quiet = false) => {
  const problem = validate();
  if (problem) {
    message(problem, { type: "warning" });
    return false;
  }
  saving.value = true;
  try {
    if (!current.value) {
      const created = (await createClosetAnnouncement(payload())).data;
      current.value = created;
      if (pendingImage.value) {
        try {
          fill(
            (await putClosetAnnouncementImage(created.id, pendingImage.value))
              .data
          );
        } catch (error) {
          fill(created);
          failed(error, "公告已保存，但配图上传失败，请重新上传");
        }
        pendingImage.value = undefined;
      } else fill(created);
    } else {
      fill(
        (
          await editClosetAnnouncement(current.value.id, {
            ...payload(true),
            revision: current.value.revision,
            bumpContentVersion: form.bump
          })
        ).data
      );
    }
    if (!quiet) message("已保存", { type: "success" });
    return true;
  } catch (error) {
    failed(error, "保存失败，请刷新后重试");
    return false;
  } finally {
    saving.value = false;
  }
};

const sendTest = async () => {
  if (form.audience.testers.length === 0) {
    message("请先在“受众”里填写测试名单", { type: "warning" });
    return;
  }
  if (dirty.value && !(await save(true))) return;
  const item = current.value;
  if (!item) return;
  saving.value = true;
  try {
    fill((await testClosetAnnouncement(item.id, item.revision)).data);
    message("已发给测试名单，只有他们能看到，不计统计", { type: "success" });
  } catch (error) {
    failed(error, "进入测试失败");
  } finally {
    saving.value = false;
  }
};

const confirming = ref(false);
const willAppear = computed(() =>
  selectedSlots.value.map(slot =>
    slot === "INBOX"
      ? SLOT_LABEL[slot]
      : `${SLOT_LABEL[slot]}（${FREQUENCY_SHORT[form.placements[slot].frequency]}）`
  )
);
const disabledSlots = computed(() =>
  selectedSlots.value.filter(
    slot =>
      slotSettings.value.find(item => item.slot === slot)?.enabled === false
  )
);
const askPublish = async () => {
  if (dirty.value && !(await save(true))) return;
  if (selectedSlots.value.length === 0) {
    message("请至少选一个投放位置", { type: "warning" });
    return;
  }
  confirming.value = true;
  void refreshReach();
};
const publish = async () => {
  const item = current.value;
  if (!item || saving.value) return;
  saving.value = true;
  try {
    fill((await publishClosetAnnouncement(item.id, item.revision)).data);
    confirming.value = false;
    message("已发布", { type: "success" });
  } catch (error) {
    confirming.value = false;
    failed(error, "发布失败，请检查内容后重试");
  } finally {
    saving.value = false;
  }
};

const stateType = computed(() =>
  state.value === "LIVE"
    ? "success"
    : state.value === "TESTING" || state.value === "SCHEDULED"
      ? "warning"
      : "info"
);

onMounted(async () => {
  loading.value = true;
  try {
    slotSettings.value = (await getClosetAnnouncementSlots()).data.items;
  } catch (error) {
    if (isClosetServiceUnavailable(error)) emit("unavailable");
  }
  try {
    if (props.id) {
      fill((await getClosetAnnouncement(props.id)).data);
      await loadImage();
    } else {
      const now = Date.now();
      form.range = [toPickerDate(now), toPickerDate(now + 7 * DAY)];
      form.placements.INBOX = { on: true, frequency: "UNTIL_CLOSED" };
      for (const slot of SLOT_ORDER)
        form.placements[slot].frequency = defaultFrequency(slot);
      saved.value = snapshot();
    }
  } catch (error) {
    failed(error, "读取公告失败");
    emit("back");
  } finally {
    loading.value = false;
  }
  void refreshReach();
});
onBeforeUnmount(() => {
  clearTimeout(reachTimer);
  setImageUrl("");
});
</script>

<template>
  <el-card v-loading="loading" shadow="never">
    <template #header>
      <div class="flex flex-wrap items-center gap-3">
        <div class="mr-auto">
          <h2 class="text-base font-semibold">
            {{ current ? "编辑公告" : "新建公告" }}
            <el-tag
              v-if="state"
              :type="stateType"
              class="ml-2"
              effect="light"
              >{{ STATE_LABEL[state] }}</el-tag
            >
          </h2>
          <p class="text-xs text-[var(--el-text-color-secondary)]">
            左边写内容、选位置和受众，右边的手机框实时预览。先发给测试名单看效果，再正式发布。
          </p>
        </div>
        <el-button @click="emit('back')">返回列表</el-button>
        <el-button v-if="current" @click="emit('stats', current.id)"
          >看数据</el-button
        >
        <el-button
          v-if="writable"
          :loading="saving"
          :disabled="!dirty"
          @click="save()"
          >保存</el-button
        >
        <el-button
          v-if="writable && !isPublished"
          :disabled="saving"
          @click="sendTest"
          >发给测试名单</el-button
        >
        <el-button
          v-if="publishable && !isPublished"
          type="primary"
          :disabled="saving"
          @click="askPublish"
          >正式发布</el-button
        >
      </div>
    </template>

    <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <el-form label-position="top" :disabled="locked" class="min-w-0">
        <h3 class="mb-3 text-sm font-semibold">内容</h3>
        <el-form-item label="标题">
          <el-input v-model="form.title" maxlength="30" show-word-limit />
        </el-form-item>
        <el-form-item label="摘要（今天 / 试穿横幅、公告列表和消息中心的第二行显示；不填则取正文第一段）">
          <el-input v-model="form.summary" maxlength="60" show-word-limit />
        </el-form-item>
        <el-form-item
          label="正文（纯文本：空行分段，“- ”开头为列表，不支持链接与格式）"
        >
          <el-input
            v-model="form.body"
            type="textarea"
            :autosize="{ minRows: 4, maxRows: 14 }"
            maxlength="2000"
            show-word-limit
          />
        </el-form-item>
        <el-form-item label="配图（jpg / png / webp，2MB 以内）">
          <div class="flex items-center gap-3">
            <img
              v-if="hasImage"
              :src="imageUrl"
              alt="配图"
              class="h-16 w-16 rounded object-cover"
            />
            <el-upload
              :show-file-list="false"
              accept="image/jpeg,image/png,image/webp"
              :before-upload="pickImage"
              :disabled="locked"
            >
              <el-button>{{ hasImage ? "更换" : "上传" }}</el-button>
            </el-upload>
            <el-button v-if="hasImage" link type="danger" @click="dropImage"
              >移除</el-button
            >
          </div>
        </el-form-item>
        <div class="grid gap-x-4 sm:grid-cols-2">
          <el-form-item label="级别（只决定小标签与颜色）">
            <el-select v-model="form.level" class="w-full">
              <el-option
                v-for="level in levels"
                :key="level"
                :label="LEVEL_LABEL[level]"
                :value="level"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="置顶权重（0～100，越大越靠前）">
            <el-input-number v-model="form.weight" :min="0" :max="100" />
          </el-form-item>
          <el-form-item label="按钮文字（≤8 字，不填则没有按钮）">
            <el-input
              v-model="form.actionText"
              maxlength="8"
              placeholder="去看看"
            />
          </el-form-item>
          <el-form-item label="按钮链接（站内路由如 /try，或 https 外链）">
            <el-input
              v-model="form.actionUrl"
              maxlength="200"
              :disabled="!form.actionText.trim()"
              placeholder="/try"
            />
          </el-form-item>
        </div>
        <el-form-item label="可关闭">
          <el-switch v-model="form.closable" :disabled="!canUnclose" />
          <span class="ml-3 text-xs text-[var(--el-text-color-secondary)]">{{
            canUnclose
              ? "不可关闭的公告到期自动消失（如维护进行中）"
              : "只有“重要”级别、且只投放在顶部条、登录页或消息中心的公告才能设为不可关闭，当前已锁定为可关闭"
          }}</span>
        </el-form-item>

        <h3 class="mb-3 mt-2 text-sm font-semibold">时间</h3>
        <el-form-item
          label="开始与结束（上海时间；结束必填，最长 90 天，到点自动下线）"
        >
          <el-date-picker
            v-model="form.range"
            type="datetimerange"
            range-separator="至"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            class="!w-full max-w-lg"
          />
        </el-form-item>

        <h3 class="mb-3 mt-2 text-sm font-semibold">投放位置与频率</h3>
        <div class="mb-4 space-y-2">
          <div
            v-for="slot in SLOT_ORDER"
            :key="slot"
            class="flex flex-wrap items-center gap-3 rounded border border-[var(--el-border-color-lighter)] px-3 py-2"
          >
            <el-checkbox v-model="form.placements[slot].on" class="!w-36">{{
              SLOT_LABEL[slot]
            }}</el-checkbox>
            <el-select
              v-if="form.placements[slot].on && slot !== 'INBOX'"
              v-model="form.placements[slot].frequency"
              class="!w-40"
              size="small"
            >
              <el-option
                v-for="frequency in frequencies"
                :key="frequency"
                :label="FREQUENCY_LABEL[frequency]"
                :value="frequency"
              />
            </el-select>
            <span class="text-xs text-[var(--el-text-color-secondary)]">{{
              SLOT_WHERE[slot]
            }}</span>
            <el-tag
              v-if="
                form.placements[slot].on &&
                slotSettings.find(item => item.slot === slot)?.enabled === false
              "
              type="warning"
              size="small"
              effect="plain"
              >位置已关闭</el-tag
            >
          </div>
        </div>

        <h3 class="mb-3 mt-2 text-sm font-semibold">受众</h3>
        <AudienceEditor v-model="form.audience" :disabled="locked" />
        <div class="mt-3 text-sm">
          预计触达：<span class="font-medium">{{
            reaching ? "计算中…" : reachText
          }}</span>
          <span class="ml-2 text-xs text-[var(--el-text-color-secondary)]"
            >只给数字；不足 20 人不显示具体数</span
          >
        </div>

        <el-form-item
          v-if="isPublished"
          class="mt-4"
          label="已发布的公告改了内容后"
        >
          <el-switch v-model="form.bump" />
          <span class="ml-3 text-xs text-[var(--el-text-color-secondary)]"
            >重新提醒：看过的人红点重新亮起，按频率再出现一次（内容版本
            +1）</span
          >
        </el-form-item>
        <p
          v-if="current"
          class="mt-4 text-xs text-[var(--el-text-color-secondary)]"
        >
          创建（上海时间） {{ formatShanghai(current.createdAtMs)
          }}{{ current.createdBy ? ` · ${current.createdBy}` : "" }}； 最近修改
          {{ formatShanghai(current.updatedAtMs)
          }}{{ current.updatedBy ? ` · ${current.updatedBy}` : "" }}； 内容版本
          {{ current.contentVersion }}
        </p>
      </el-form>

      <div class="lg:sticky lg:top-4 lg:self-start">
        <div v-if="selectedSlots.length" class="mb-3 flex justify-center">
          <el-radio-group v-model="previewSlot" size="small">
            <el-radio-button
              v-for="slot in selectedSlots"
              :key="slot"
              :value="slot"
              >{{ SLOT_LABEL[slot] }}</el-radio-button
            >
          </el-radio-group>
        </div>
        <AnnouncementPreview
          :placement="selectedSlots.length ? previewSlot : 'POPUP'"
          :title="form.title"
          :summary="form.summary"
          :body="form.body"
          :level="form.level"
          :action="previewAction"
          :closable="form.closable"
          :image-url="imageUrl"
        />
        <p
          v-if="!selectedSlots.length"
          class="mt-3 text-center text-xs text-[var(--el-text-color-secondary)]"
        >
          还没选投放位置，这里按打开弹窗预览
        </p>
      </div>
    </div>

    <el-dialog
      v-model="confirming"
      title="正式发布"
      width="480px"
      :close-on-click-modal="false"
    >
      <div class="space-y-3 text-sm">
        <div>
          <div class="mb-1 text-[var(--el-text-color-secondary)]">将出现在</div>
          <div class="font-medium">{{ willAppear.join("、") }}</div>
        </div>
        <div>
          <div class="mb-1 text-[var(--el-text-color-secondary)]">时间</div>
          <div>
            {{
              form.range
                ? `${formatShanghai(fromPickerDate(form.range[0]))} 至 ${formatShanghai(fromPickerDate(form.range[1]))}（上海时间）`
                : "—"
            }}
          </div>
        </div>
        <div>
          <div class="mb-1 text-[var(--el-text-color-secondary)]">预计触达</div>
          <div class="font-medium">{{ reaching ? "计算中…" : reachText }}</div>
        </div>
        <el-alert
          v-if="disabledSlots.length"
          type="warning"
          :closable="false"
          :title="`${disabledSlots.map(slot => SLOT_LABEL[slot]).join('、')} 当前在“位置管理”里是关闭的，发布后不会在那里出现`"
        />
      </div>
      <template #footer>
        <el-button :disabled="saving" @click="confirming = false"
          >再看看</el-button
        >
        <el-button type="primary" :loading="saving" @click="publish"
          >确认发布</el-button
        >
      </template>
    </el-dialog>
  </el-card>
</template>
