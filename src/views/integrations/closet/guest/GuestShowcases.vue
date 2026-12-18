<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessageBox } from "element-plus";
import {
  activateGuestSnapshot,
  bindGuestShowcase,
  getGuestShowcases,
  getGuestSnapshots,
  GUEST_VARIANTS,
  previewGuest,
  publishGuest,
  unbindGuestShowcase,
  VARIANT_LABEL,
  type GuestPreview,
  type GuestShowcase,
  type GuestShowcases,
  type GuestSnapshotItem,
  type GuestVariant
} from "@/api/closet/guest";
import { useCurrentPermissions } from "@/composables/useCurrentPermissions";
import ClosetUnavailable from "../ClosetUnavailable.vue";
import { bytes, formatTime, useClosetRequest } from "../useClosetRequest";
import { message } from "@/utils/message";
import { failureLines, failureMessage } from "./guestErrors";
import GuestPreviewPanel from "./GuestPreviewPanel.vue";

defineOptions({ name: "ClosetGuestShowcases" });
const { can } = useCurrentPermissions();
const writable = computed(() => can("closet:guest:write"));
const publishable = computed(() => can("closet:guest:publish"));
const { loading, unavailable, errorMessage, run } = useClosetRequest();

const data = ref<GuestShowcases>();
const snapshots = ref<GuestSnapshotItem[]>([]);
const items = computed(() =>
  GUEST_VARIANTS.map(
    variant =>
      data.value?.items.find(item => item.variant === variant) ??
      ({
        variant,
        bound: false,
        username: null,
        displayName: null,
        boundAtMs: null,
        boundBy: null,
        rightsConfirmedAtMs: null,
        counts: {
          garments: 0,
          outfits: 0,
          renders: 0,
          models: 0,
          creations: 0
        },
        changedSincePublish: null
      } as GuestShowcase)
  )
);
const load = async () => {
  const ok = await run(
    () => Promise.all([getGuestShowcases(), getGuestSnapshots()]),
    ([showcases, list]) => {
      data.value = showcases.data;
      snapshots.value = list.data.items;
    }
  );
  return ok;
};

const countLabels: [keyof GuestShowcase["counts"], string][] = [
  ["garments", "衣物"],
  ["outfits", "搭配"],
  ["renders", "上身图"],
  ["models", "形象图"],
  ["creations", "作品"]
];

// 绑定
const bindOpen = ref(false);
const bindVariant = ref<GuestVariant>("FEMALE");
const bindForm = reactive({ username: "", password: "", rights: false });
const binding = ref(false);
const openBind = (variant: GuestVariant) => {
  bindVariant.value = variant;
  bindForm.username = "";
  bindForm.password = "";
  bindForm.rights = false;
  bindOpen.value = true;
};
const submitBind = async () => {
  if (!bindForm.rights || !bindForm.username.trim() || !bindForm.password)
    return;
  binding.value = true;
  try {
    await bindGuestShowcase(bindVariant.value, {
      username: bindForm.username.trim(),
      password: bindForm.password,
      rightsConfirmed: true
    });
    bindOpen.value = false;
    message("已绑定展柜账号", { type: "success" });
    preview.value = undefined;
    await load();
  } catch (error) {
    message(failureMessage(error, "绑定失败，请稍后重试"), { type: "error" });
  } finally {
    bindForm.password = "";
    binding.value = false;
  }
};
const unbind = async (variant: GuestVariant) => {
  try {
    await ElMessageBox.confirm(
      `解绑后，“${VARIANT_LABEL[variant]}”这一套在下次发布时就没有内容了；已经发布的版本不受影响。账号本身不会被删除。`,
      `解绑${VARIANT_LABEL[variant]}展柜`,
      { type: "warning", confirmButtonText: "解绑", cancelButtonText: "取消" }
    );
  } catch {
    return;
  }
  try {
    await unbindGuestShowcase(variant);
    message("已解绑", { type: "success" });
    preview.value = undefined;
    await load();
  } catch (error) {
    message(failureMessage(error, "解绑失败，请稍后重试"), { type: "error" });
  }
};

// 预览与发布
const preview = ref<GuestPreview>();
const previewing = ref(false);
const publishing = ref(false);
const hasError = computed(
  () => preview.value?.checks.some(check => check.level === "ERROR") ?? false
);
const runPreview = async () => {
  previewing.value = true;
  try {
    preview.value = (await previewGuest()).data;
  } catch (error) {
    message(failureMessage(error, "预览生成失败，请稍后重试"), {
      type: "error"
    });
  } finally {
    previewing.value = false;
  }
};
const publish = async () => {
  if (!preview.value || hasError.value) return;
  try {
    await ElMessageBox.confirm(
      "发布后，游客马上看到这份内容；原来的版本会保留，可以随时切回。",
      "发布游客内容",
      { type: "warning", confirmButtonText: "发布", cancelButtonText: "取消" }
    );
  } catch {
    return;
  }
  publishing.value = true;
  try {
    const result = (await publishGuest()).data;
    message(`已发布，${result.images} 张图，${bytes(result.bytes)}`, {
      type: "success"
    });
    preview.value = undefined;
    await load();
  } catch (error) {
    const lines = failureLines(error);
    message(
      lines.length
        ? lines.join("；")
        : failureMessage(error, "发布失败，请先重新预览"),
      { type: "error" }
    );
  } finally {
    publishing.value = false;
  }
};
const activate = async (item: GuestSnapshotItem) => {
  try {
    await ElMessageBox.confirm(
      `游客会马上改看版本 ${item.version}（${formatTime(item.publishedAtMs)} 发布）。`,
      "切回这个版本",
      { type: "warning", confirmButtonText: "切回", cancelButtonText: "取消" }
    );
  } catch {
    return;
  }
  try {
    await activateGuestSnapshot(item.version);
    message("已切回这个版本", { type: "success" });
    await load();
  } catch (error) {
    message(failureMessage(error, "切换失败，请稍后重试"), { type: "error" });
  }
};

onMounted(() => void load());
</script>

<template>
  <div v-loading="loading && !data" class="space-y-4">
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
        title="每个分套绑定一个展柜账号。发布时把账号里能公开的内容整个打包成快照，个人资料、聊天、穿搭收藏不会带出去；不想展示的内容，直接在展柜账号里删除。账号里的改动要重新发布才会生效。"
      />

      <div class="flex flex-wrap items-center gap-3">
        <div class="mr-auto text-sm">
          <span class="text-[var(--el-text-color-secondary)]"
            >游客现在看到的版本：</span
          >
          <template v-if="data?.activeVersion">
            <code>{{ data.activeVersion }}</code>
            <span class="ml-2 text-xs text-[var(--el-text-color-secondary)]"
              >{{ formatTime(data.lastPublishedAtMs) }} 发布</span
            >
          </template>
          <span v-else>还没有发布过</span>
        </div>
        <el-button :loading="loading" @click="load">刷新</el-button>
        <el-button :loading="previewing" @click="runPreview">{{
          previewing ? "生成中，第一次可能要一分多钟" : "预览"
        }}</el-button>
        <el-tooltip
          :disabled="!!preview && !hasError"
          :content="
            preview
              ? '预览里有红色的错误，先处理再发布'
              : '先点“预览”看一遍再发布'
          "
        >
          <span>
            <el-button
              type="primary"
              :loading="publishing"
              :disabled="!publishable || !preview || hasError"
              @click="publish"
              >发布</el-button
            >
          </span>
        </el-tooltip>
      </div>

      <div class="grid gap-3 md:grid-cols-3">
        <el-card v-for="item in items" :key="item.variant" shadow="never">
          <template #header>
            <div class="flex items-center gap-2">
              <span class="mr-auto font-semibold"
                >{{ VARIANT_LABEL[item.variant] }}展柜</span
              >
              <el-tag v-if="!item.bound" type="info" effect="light"
                >未绑定</el-tag
              >
              <el-tag
                v-else-if="item.changedSincePublish"
                type="warning"
                effect="light"
                >发布后有改动</el-tag
              >
              <el-tag v-else type="success" effect="light">与已发布一致</el-tag>
            </div>
          </template>
          <template v-if="item.bound">
            <p class="text-sm">
              账号：<b>{{ item.username }}</b>
              <span
                v-if="item.displayName"
                class="text-[var(--el-text-color-secondary)]"
                >（{{ item.displayName }}）</span
              >
            </p>
            <p class="text-xs text-[var(--el-text-color-secondary)]">
              {{ formatTime(item.boundAtMs) }} 由
              {{ item.boundBy || "—" }} 绑定，使用权声明于
              {{ formatTime(item.rightsConfirmedAtMs) }} 确认
            </p>
            <div class="mt-3 grid grid-cols-5 gap-2 text-center">
              <div v-for="[key, label] in countLabels" :key="key">
                <div class="text-lg font-semibold">{{ item.counts[key] }}</div>
                <div class="text-xs text-[var(--el-text-color-secondary)]">
                  {{ label }}
                </div>
              </div>
            </div>
            <p class="mt-1 text-xs text-[var(--el-text-color-secondary)]">
              条数是账号里现在能发布的，还没按上限截断。
            </p>
          </template>
          <p v-else class="text-sm text-[var(--el-text-color-secondary)]">
            还没有绑定展柜账号，这一套发布后没有内容。
          </p>
          <div class="mt-3 flex gap-2">
            <el-button
              size="small"
              :disabled="!writable"
              @click="openBind(item.variant)"
              >{{ item.bound ? "更换账号" : "绑定账号" }}</el-button
            >
            <el-button
              v-if="item.bound"
              size="small"
              type="danger"
              plain
              :disabled="!writable"
              @click="unbind(item.variant)"
              >解绑</el-button
            >
          </div>
        </el-card>
      </div>

      <GuestPreviewPanel v-if="preview" :preview="preview" />

      <section class="space-y-2">
        <h3 class="text-sm font-semibold">快照版本</h3>
        <p class="text-xs text-[var(--el-text-color-secondary)]">
          最多保留最近 3
          个版本。发现新版本有问题，可以切回旧版本，游客马上改看旧内容。
        </p>
        <el-table :data="snapshots" size="small" empty-text="还没有发布过快照">
          <el-table-column label="版本" min-width="170">
            <template #default="{ row }"
              ><code>{{ row.version }}</code>
              <el-tag
                v-if="row.active"
                class="ml-2"
                type="success"
                effect="light"
                >生效中</el-tag
              ></template
            >
          </el-table-column>
          <el-table-column label="发布时间" min-width="160">
            <template #default="{ row }">{{
              formatTime(row.publishedAtMs)
            }}</template>
          </el-table-column>
          <el-table-column label="发布人" prop="publishedBy" width="120" />
          <el-table-column label="图片" prop="images" width="80" />
          <el-table-column label="大小" width="100">
            <template #default="{ row }">{{ bytes(row.bytes) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="130">
            <template #default="{ row }">
              <el-button
                v-if="!row.active"
                link
                type="primary"
                :disabled="!publishable"
                @click="activate(row)"
                >切回这个版本</el-button
              >
            </template>
          </el-table-column>
        </el-table>
      </section>
    </template>

    <el-dialog
      v-model="bindOpen"
      :title="`绑定${VARIANT_LABEL[bindVariant]}展柜账号`"
      width="460px"
      append-to-body
    >
      <el-form label-width="80px" @submit.prevent>
        <el-form-item label="用户名">
          <el-input
            v-model="bindForm.username"
            maxlength="80"
            autocomplete="off"
          />
        </el-form-item>
        <el-form-item label="密码">
          <el-input
            v-model="bindForm.password"
            type="password"
            show-password
            maxlength="200"
            autocomplete="new-password"
          />
        </el-form-item>
        <el-form-item>
          <el-checkbox v-model="bindForm.rights"
            >这个账号里带人物的图都有使用权且不含未成年人</el-checkbox
          >
        </el-form-item>
        <p class="text-xs text-[var(--el-text-color-secondary)]">
          密码只用来验证一次，不会保存。账号或密码不对、账号已停用，都会提示“账号或密码不正确”。
        </p>
      </el-form>
      <template #footer>
        <el-button @click="bindOpen = false">取消</el-button>
        <el-button
          type="primary"
          :loading="binding"
          :disabled="
            !bindForm.rights || !bindForm.username.trim() || !bindForm.password
          "
          @click="submitBind"
          >绑定</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>
