<script setup lang="ts">
import { computed, ref } from "vue";
import {
  getGuestPreviewMedia,
  GUEST_VARIANTS,
  OCCASION_LABEL,
  OCCASIONS,
  VARIANT_LABEL,
  type GuestPreview,
  type GuestSnapshotGarment,
  type GuestSnapshotImage,
  type GuestVariant
} from "@/api/closet/guest";
import PresetImage from "../PresetImage.vue";
import { bytes } from "../useClosetRequest";

defineOptions({ name: "ClosetGuestPreviewPanel" });
const props = defineProps<{ preview: GuestPreview }>();

const variants = computed(() =>
  GUEST_VARIANTS.filter(variant => props.preview.snapshot.variants[variant])
);
const active = ref<GuestVariant>();
const current = computed(() => {
  const variant =
    active.value && variants.value.includes(active.value)
      ? active.value
      : variants.value[0];
  return variant ? props.preview.snapshot.variants[variant] : undefined;
});
const currentName = computed({
  get: () =>
    active.value && variants.value.includes(active.value)
      ? active.value
      : variants.value[0],
  set: value => (active.value = value as GuestVariant)
});

/** 图片地址的最后一段是文件名；预览图只能带管理员登录态取，所以用 blob 加载。 */
const fileOf = (url: string) => url.split("?")[0].split("/").pop() ?? "";
const load = (url: string) => () =>
  getGuestPreviewMedia(props.preview.draftId, fileOf(url));
const garmentMap = computed(() => {
  const map = new Map<string, GuestSnapshotGarment>();
  for (const garment of current.value?.garments ?? [])
    map.set(garment.id, garment);
  return map;
});
const thumbs = (ids: string[]) =>
  ids
    .map(id => garmentMap.value.get(id))
    .filter((item): item is GuestSnapshotGarment => !!item);
const imageGroups = computed<[string, GuestSnapshotImage[]][]>(() => [
  ["上身图", current.value?.renders ?? []],
  ["形象图", current.value?.models ?? []],
  ["作品", current.value?.creations ?? []]
]);
const levelType = (level: string) => (level === "ERROR" ? "error" : "warning");
const variantLabel = (variant?: string | null) =>
  variant ? (VARIANT_LABEL[variant as GuestVariant] ?? variant) : "";
</script>

<template>
  <el-card shadow="never">
    <template #header>
      <div class="flex flex-wrap items-center gap-3">
        <div class="mr-auto">
          <h3 class="text-sm font-semibold">预览（还没有发布）</h3>
          <p class="text-xs text-[var(--el-text-color-secondary)]">
            这是按展柜账号现在的内容打包出来的样子，共
            {{ preview.stats.images }} 张图、{{
              bytes(preview.stats.bytes)
            }}；草稿保留 30 分钟。
          </p>
        </div>
      </div>
    </template>

    <div class="space-y-2">
      <el-alert
        v-for="(check, index) in preview.checks"
        :key="index"
        :type="levelType(check.level)"
        show-icon
        :closable="false"
        :title="`${check.level === 'ERROR' ? '错误' : '提醒'}：${variantLabel(check.variant) ? variantLabel(check.variant) + ' · ' : ''}${check.message}`"
      />
      <el-alert
        v-if="!preview.checks.length"
        type="success"
        show-icon
        :closable="false"
        title="检查全部通过"
      />
    </div>

    <el-empty
      v-if="!variants.length"
      description="没有可预览的内容"
      :image-size="64"
    />
    <el-tabs v-else v-model="currentName" class="mt-3">
      <el-tab-pane
        v-for="variant in variants"
        :key="variant"
        :label="`${VARIANT_LABEL[variant]}`"
        :name="variant"
      />
    </el-tabs>

    <div v-if="current" class="space-y-5">
      <section>
        <h4 class="mb-2 text-sm font-semibold">
          衣物（{{ current.garments.length }}）
        </h4>
        <div
          v-if="current.garments.length"
          class="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-10"
        >
          <div
            v-for="garment in current.garments"
            :key="garment.id"
            :title="`${garment.name} · ${garment.category} · ${garment.color}`"
          >
            <PresetImage :label="garment.name" :load="load(garment.thumbUrl)" />
            <div class="truncate text-xs">{{ garment.name }}</div>
          </div>
        </div>
        <el-empty v-else description="没有衣物" :image-size="48" />
      </section>

      <section>
        <h4 class="mb-2 text-sm font-semibold">
          搭配（{{ current.outfits.length }}）
        </h4>
        <div v-if="current.outfits.length" class="grid gap-3 md:grid-cols-2">
          <div
            v-for="outfit in current.outfits"
            :key="outfit.id"
            class="rounded border border-[var(--el-border-color-lighter)] p-2"
          >
            <div class="mb-1 text-xs">{{ outfit.name }}</div>
            <div class="grid grid-cols-6 gap-1">
              <PresetImage
                v-for="garment in thumbs(outfit.garmentIds)"
                :key="garment.id"
                :label="garment.name"
                :load="load(garment.thumbUrl)"
              />
            </div>
          </div>
        </div>
        <el-empty v-else description="没有搭配" :image-size="48" />
      </section>

      <section>
        <h4 class="mb-2 text-sm font-semibold">今天各场合的穿搭</h4>
        <p class="mb-2 text-xs text-[var(--el-text-color-secondary)]">
          每个场合最多 8 套，少于 3 套会有提醒。
        </p>
        <div v-for="occasion in OCCASIONS" :key="occasion" class="mb-3">
          <div class="mb-1 text-xs font-semibold">
            {{ OCCASION_LABEL[occasion] }}（{{
              current.today[occasion]?.length ?? 0
            }}
            套）
          </div>
          <div
            v-if="current.today[occasion]?.length"
            class="grid gap-2 md:grid-cols-2 xl:grid-cols-4"
          >
            <div
              v-for="item in current.today[occasion]"
              :key="item.id"
              class="rounded border border-[var(--el-border-color-lighter)] p-2"
            >
              <div class="grid grid-cols-5 gap-1">
                <PresetImage
                  v-for="garment in thumbs(item.garmentIds)"
                  :key="garment.id"
                  :label="garment.name"
                  :load="load(garment.thumbUrl)"
                />
              </div>
              <p
                v-if="item.highlights.length"
                class="mt-1 text-xs text-[var(--el-text-color-secondary)]"
              >
                {{ item.highlights.join("；") }}
              </p>
            </div>
          </div>
          <p v-else class="text-xs text-[var(--el-text-color-secondary)]">
            这个场合没有搭出穿搭
          </p>
        </div>
      </section>

      <section v-for="[title, list] in imageGroups" :key="title">
        <h4 class="mb-2 text-sm font-semibold">
          {{ title }}（{{ list.length }}）
        </h4>
        <div
          v-if="list.length"
          class="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8"
        >
          <div v-for="image in list" :key="image.id">
            <PresetImage
              :label="image.name || image.effect || title"
              :load="load(image.thumbUrl)"
            />
            <div v-if="image.name || image.effect" class="truncate text-xs">
              {{ image.name || image.effect }}
            </div>
          </div>
        </div>
        <p v-else class="text-xs text-[var(--el-text-color-secondary)]">
          没有内容，或这个入口在“开关与限流”里关着
        </p>
      </section>
    </div>
  </el-card>
</template>
