<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessageBox } from "element-plus";
import {
  getGuestSettings,
  putGuestSettings,
  type GuestSettings,
  type GuestSettingsInput
} from "@/api/closet/guest";
import { useCurrentPermissions } from "@/composables/useCurrentPermissions";
import ClosetUnavailable from "../ClosetUnavailable.vue";
import { useClosetRequest } from "../useClosetRequest";
import { message } from "@/utils/message";
import { failureMessage } from "./guestErrors";

defineOptions({ name: "ClosetGuestSettings" });
const { can } = useCurrentPermissions();
const writable = computed(() => can("closet:guest:write"));
const { loading, unavailable, errorMessage, run } = useClosetRequest();

const settings = ref<GuestSettings>();
const form = reactive<GuestSettingsInput>({
  enabledOverride: null,
  entries: { try: true, renders: true, models: true, creations: true },
  limits: {
    snapshotPerMinute: 60,
    mediaPerMinute: 600,
    tryPerMinute: 6,
    tryPerDay: 60,
    tryGlobalPerDay: 3000,
    eventsPerMinute: 30,
    tryConcurrency: 2
  },
  caps: { garments: 120, outfits: 40, renders: 30, models: 10, creations: 30 },
  rawRetentionDays: 30,
  autoPublish: false
});
const saving = ref(false);

const fill = (value: GuestSettings) => {
  settings.value = value;
  form.enabledOverride = value.enabledOverride;
  Object.assign(form.entries, value.entries);
  Object.assign(form.limits, value.limits);
  Object.assign(form.caps, value.caps);
  form.rawRetentionDays = value.rawRetentionDays;
  form.autoPublish = value.autoPublish;
};
const load = () => run(getGuestSettings, ({ data }) => fill(data));

/** 提交完整对象；开、关、恢复默认只改 enabledOverride，其余沿用已保存的值，不带走表单里没保存的改动。 */
const payload = (
  source: GuestSettingsInput,
  enabledOverride: boolean | null
): GuestSettingsInput => ({
  enabledOverride,
  entries: { ...source.entries },
  limits: { ...source.limits },
  caps: { ...source.caps },
  rawRetentionDays: source.rawRetentionDays,
  autoPublish: source.autoPublish
});
const submit = async (body: GuestSettingsInput, done: string) => {
  saving.value = true;
  try {
    fill((await putGuestSettings(body)).data);
    message(done, { type: "success" });
  } catch (error) {
    message(failureMessage(error, "没有保存成功，请刷新后重试"), {
      type: "error"
    });
  } finally {
    saving.value = false;
  }
};
const save = () => submit(payload(form, form.enabledOverride), "设置已保存");
const switchTo = async (value: boolean | null) => {
  const current = settings.value;
  if (!current) return;
  if (value === false) {
    try {
      await ElMessageBox.confirm(
        "关闭后，没登录的人和以前一样只能看到登录页，已登录用户不受影响。",
        "关闭游客体验",
        { type: "warning", confirmButtonText: "关闭", cancelButtonText: "取消" }
      );
    } catch {
      return;
    }
  }
  await submit(
    payload(current, value),
    value === null
      ? "已恢复部署默认值"
      : value
        ? "游客体验已开启"
        : "游客体验已关闭"
  );
};

const entryRows = [
  ["try", "试搭", "用自己有的预设单品搭一套"],
  ["renders", "上身图", "展柜账号里做好的上身图"],
  ["models", "形象图", "展柜账号里的形象图"],
  ["creations", "作品", "展柜账号里的创作作品"]
] as const;
const limitRows: [
  keyof GuestSettingsInput["limits"],
  string,
  string,
  number
][] = [
  ["snapshotPerMinute", "读取内容", "每个地址每分钟次数", 100000],
  ["mediaPerMinute", "读取图片", "每个地址每分钟张数", 100000],
  ["tryPerMinute", "试搭（每分钟）", "每个访客每分钟次数", 100000],
  ["tryPerDay", "试搭（每天）", "每个访客每天次数", 100000],
  ["tryGlobalPerDay", "试搭（全站每天）", "所有游客合计每天次数", 100000],
  ["eventsPerMinute", "访问记录上报", "每个访客每分钟批数", 100000],
  [
    "tryConcurrency",
    "同时试搭",
    "同一时刻最多同时算几个，超出会提示稍后再试",
    8
  ]
];
const capRows: [keyof GuestSettingsInput["caps"], string][] = [
  ["garments", "衣物"],
  ["outfits", "搭配"],
  ["renders", "上身图"],
  ["models", "形象图"],
  ["creations", "作品"]
];
const sourceText = computed(() => {
  const s = settings.value;
  if (!s) return "";
  if (s.clientIpSource === "remoteAddr")
    return "直接连接的地址（没有经过代理）";
  return `请求头 ${s.clientIpSource.replace(/^header:/, "")} 的第一个值`;
});

onMounted(() => void load());
</script>

<template>
  <div v-loading="loading && !settings" class="space-y-4">
    <ClosetUnavailable v-if="unavailable" :loading="loading" @retry="load" />
    <el-alert
      v-else-if="errorMessage"
      :title="errorMessage"
      type="error"
      :closable="false"
      ><el-button link @click="load">重试</el-button></el-alert
    >
    <template v-else>
      <el-alert
        type="info"
        show-icon
        :closable="false"
        title="游客体验的总开关、对游客开放哪些入口，以及游客接口的限流。关闭后，没登录的人和以前一样只能看到登录页。"
      />

      <template v-if="settings">
        <section class="space-y-3">
          <h3 class="text-sm font-semibold">生效状态</h3>
          <div class="flex flex-wrap items-center gap-3">
            <el-tag
              :type="settings.enabled ? 'success' : 'info'"
              effect="light"
              >{{ settings.enabled ? "已开启" : "已关闭" }}</el-tag
            >
            <span class="text-xs text-[var(--el-text-color-secondary)]">
              {{
                settings.enabledOverride === null
                  ? "现在跟随部署默认值"
                  : "现在由管理员设置，不看部署默认值"
              }}；部署默认：{{ settings.deployDefault ? "开" : "关" }}
            </span>
            <span class="ml-auto flex flex-wrap gap-2">
              <el-button
                type="primary"
                :disabled="!writable || settings.enabledOverride === true"
                :loading="saving"
                @click="switchTo(true)"
                >开启</el-button
              >
              <el-button
                :disabled="!writable || settings.enabledOverride === false"
                :loading="saving"
                @click="switchTo(false)"
                >关闭</el-button
              >
              <el-button
                :disabled="!writable || settings.enabledOverride === null"
                :loading="saving"
                @click="switchTo(null)"
                >恢复部署默认值</el-button
              >
            </span>
          </div>
          <p class="text-xs text-[var(--el-text-color-secondary)]">
            还没有发布过快照时，即使开启，游客也看不到内容，和关闭一样。这三个按钮立即生效，只改开关，不会带走下面还没保存的修改。
          </p>
        </section>

        <el-form label-width="150px" :disabled="!writable" class="space-y-6">
          <section>
            <h3 class="mb-2 text-sm font-semibold">对游客开放的入口</h3>
            <el-form-item
              v-for="[key, label, hint] in entryRows"
              :key="key"
              :label="label"
            >
              <el-switch v-model="form.entries[key]" />
              <span class="ml-3 text-xs text-[var(--el-text-color-secondary)]"
                >{{ hint }}；关掉后游客看不到这一项</span
              >
            </el-form-item>
          </section>

          <section>
            <h3 class="mb-2 text-sm font-semibold">限流</h3>
            <el-form-item
              v-for="[key, label, hint, max] in limitRows"
              :key="key"
              :label="label"
            >
              <el-input-number v-model="form.limits[key]" :min="1" :max="max" />
              <span class="ml-3 text-xs text-[var(--el-text-color-secondary)]"
                >{{ hint }}（1 ～ {{ max.toLocaleString() }}）</span
              >
            </el-form-item>
          </section>

          <section>
            <h3 class="mb-2 text-sm font-semibold">发布时每类最多收多少条</h3>
            <el-form-item
              v-for="[key, label] in capRows"
              :key="key"
              :label="label"
            >
              <el-input-number v-model="form.caps[key]" :min="0" :max="500" />
              <span
                v-if="key === 'garments'"
                class="ml-3 text-xs text-[var(--el-text-color-secondary)]"
                >0 ～ 500，超出的不会发布，预览里会提示</span
              >
            </el-form-item>
          </section>

          <section>
            <h3 class="mb-2 text-sm font-semibold">数据与发布</h3>
            <el-form-item label="原始记录保存">
              <el-input-number
                v-model="form.rawRetentionDays"
                :min="7"
                :max="180"
              />
              <span class="ml-3 text-xs text-[var(--el-text-color-secondary)]"
                >天（7 ～ 180），含 IP 与浏览器信息，过期自动删除</span
              >
            </el-form-item>
            <el-form-item label="每天自动发布">
              <el-switch v-model="form.autoPublish" />
              <span class="ml-3 text-xs text-[var(--el-text-color-secondary)]"
                >每天凌晨 4 点按展柜账号的最新内容发布一次</span
              >
            </el-form-item>
            <el-form-item label="客户端 IP 来源">
              <span class="text-sm">{{ sourceText }}</span>
              <span class="ml-3 text-xs text-[var(--el-text-color-secondary)]"
                >只读，由部署配置决定；限流和封禁按这个地址判断</span
              >
            </el-form-item>
          </section>

          <el-form-item>
            <el-button
              type="primary"
              :loading="saving"
              :disabled="!writable"
              @click="save"
              >保存设置</el-button
            >
            <el-button :disabled="saving" @click="load">放弃修改</el-button>
          </el-form-item>
        </el-form>
      </template>
    </template>
  </div>
</template>
