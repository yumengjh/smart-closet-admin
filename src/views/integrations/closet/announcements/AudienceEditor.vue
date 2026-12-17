<script setup lang="ts">
import { computed } from "vue";
import {
  PLATFORM_LABEL,
  type AnnouncementAudience,
  type AnnouncementPlatform,
  type AudienceCondition
} from "@/api/closet/announcements";

// 受众只做契约里的五种条件加测试名单；遇到不认识的条件类型原样保留并标“当前版本不支持”。
const KNOWN = [
  "SIGNED_IN",
  "REGISTERED_DAYS",
  "PLATFORM",
  "MIN_WEB_VERSION",
  "ENTITLED"
] as const;
type Known = (typeof KNOWN)[number];
const platforms: AnnouncementPlatform[] = ["MOBILE", "DESKTOP", "PWA", "APP"];

const model = defineModel<AnnouncementAudience>({ required: true });
defineProps<{ disabled?: boolean }>();

const find = (type: Known) =>
  model.value.all.find(condition => condition.type === type);
const unknown = computed(() =>
  model.value.all.filter(
    condition => !(KNOWN as readonly string[]).includes(condition.type)
  )
);
const write = (type: Known, condition: AudienceCondition | null) => {
  const known = KNOWN.map(key =>
    key === type ? condition : (find(key) ?? null)
  ).filter((value): value is AudienceCondition => value !== null);
  model.value = { ...model.value, all: [...known, ...unknown.value] };
};
const toggle = (type: Known, on: boolean | string | number | undefined) => {
  if (!on) return write(type, null);
  if (type === "SIGNED_IN") write(type, { type, value: true });
  else if (type === "REGISTERED_DAYS") write(type, { type, min: 0 });
  else if (type === "PLATFORM") write(type, { type, in: ["MOBILE"] });
  else if (type === "MIN_WEB_VERSION") write(type, { type, value: "" });
  else write(type, { type, value: true });
};

const days = computed(
  () => find("REGISTERED_DAYS") as { min?: number; max?: number } | undefined
);
const setDays = (key: "min" | "max", value: number | null | undefined) => {
  const current = { ...(days.value ?? {}) };
  if (value == null) delete current[key];
  else current[key] = value;
  write("REGISTERED_DAYS", { type: "REGISTERED_DAYS", ...current });
};
const platformIn = computed(
  () =>
    (find("PLATFORM") as { in?: AnnouncementPlatform[] } | undefined)?.in ?? []
);
const version = computed(
  () => (find("MIN_WEB_VERSION") as { value?: string } | undefined)?.value ?? ""
);
const flag = (type: "SIGNED_IN" | "ENTITLED") =>
  (find(type) as { value?: boolean } | undefined)?.value ?? true;

const testers = computed({
  get: () => model.value.testers,
  set: (value: string[]) => {
    model.value = {
      ...model.value,
      testers: value.map(item => item.trim()).filter(Boolean)
    };
  }
});
</script>

<template>
  <div class="audience space-y-3">
    <p class="text-xs text-[var(--el-text-color-secondary)]">
      不设条件就是所有已登录用户；条件之间取“并且”。
    </p>

    <div class="row">
      <el-checkbox
        :model-value="!!find('SIGNED_IN')"
        :disabled="disabled"
        @change="value => toggle('SIGNED_IN', value)"
        >登录状态</el-checkbox
      >
      <el-radio-group
        v-if="find('SIGNED_IN')"
        :model-value="flag('SIGNED_IN')"
        :disabled="disabled"
        size="small"
        @change="
          value =>
            write('SIGNED_IN', { type: 'SIGNED_IN', value: Boolean(value) })
        "
      >
        <el-radio-button :value="true">已登录</el-radio-button>
        <el-radio-button :value="false"
          >未登录访客（只有登录页能显示）</el-radio-button
        >
      </el-radio-group>
    </div>

    <div class="row">
      <el-checkbox
        :model-value="!!days"
        :disabled="disabled"
        @change="value => toggle('REGISTERED_DAYS', value)"
        >注册天数</el-checkbox
      >
      <template v-if="days">
        <el-input-number
          :model-value="days.min"
          :min="0"
          :max="36500"
          size="small"
          :disabled="disabled"
          placeholder="不限"
          @change="value => setDays('min', value)"
        />
        <span>至</span>
        <el-input-number
          :model-value="days.max"
          :min="0"
          :max="36500"
          size="small"
          :disabled="disabled"
          placeholder="不限"
          @change="value => setDays('max', value)"
        />
        <span class="hint">天（0～7 就是新用户）</span>
      </template>
    </div>

    <div class="row">
      <el-checkbox
        :model-value="!!find('PLATFORM')"
        :disabled="disabled"
        @change="value => toggle('PLATFORM', value)"
        >平台</el-checkbox
      >
      <el-checkbox-group
        v-if="find('PLATFORM')"
        :model-value="platformIn"
        :disabled="disabled"
        size="small"
        @change="
          value =>
            write('PLATFORM', {
              type: 'PLATFORM',
              in: value as AnnouncementPlatform[]
            })
        "
      >
        <el-checkbox v-for="item in platforms" :key="item" :value="item">{{
          PLATFORM_LABEL[item]
        }}</el-checkbox>
      </el-checkbox-group>
    </div>

    <div class="row">
      <el-checkbox
        :model-value="!!find('MIN_WEB_VERSION')"
        :disabled="disabled"
        @change="value => toggle('MIN_WEB_VERSION', value)"
        >前端最低版本</el-checkbox
      >
      <el-input
        v-if="find('MIN_WEB_VERSION')"
        :model-value="version"
        :disabled="disabled"
        class="!w-40"
        size="small"
        placeholder="例如 1.0.40"
        @update:model-value="
          value =>
            write('MIN_WEB_VERSION', {
              type: 'MIN_WEB_VERSION',
              value: String(value).trim()
            })
        "
      />
    </div>

    <div class="row">
      <el-checkbox
        :model-value="!!find('ENTITLED')"
        :disabled="disabled"
        @change="value => toggle('ENTITLED', value)"
        >有效权益</el-checkbox
      >
      <el-radio-group
        v-if="find('ENTITLED')"
        :model-value="flag('ENTITLED')"
        :disabled="disabled"
        size="small"
        @change="
          value =>
            write('ENTITLED', { type: 'ENTITLED', value: Boolean(value) })
        "
      >
        <el-radio-button :value="true">有有效权益</el-radio-button>
        <el-radio-button :value="false">没有</el-radio-button>
      </el-radio-group>
      <span class="hint">收费关闭时这一条被忽略</span>
    </div>

    <div v-for="(condition, index) in unknown" :key="index" class="row">
      <el-tag type="warning" effect="plain">{{ condition.type }}</el-tag>
      <span class="hint">当前版本不支持，原样保留，保存时不会改动</span>
    </div>

    <div>
      <div class="mb-1 text-sm">测试名单（用户名）</div>
      <el-select
        v-model="testers"
        multiple
        filterable
        allow-create
        default-first-option
        :reserve-keyword="false"
        :disabled="disabled"
        class="w-full"
        placeholder="输入用户名后回车。先发给他们看效果，测试中不计统计"
        no-data-text="输入用户名后回车添加"
      />
    </div>
  </div>
</template>

<style scoped>
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
}

.hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
