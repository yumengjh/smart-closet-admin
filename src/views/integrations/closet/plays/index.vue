<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { ElMessageBox } from "element-plus";
import {
  batchPlays,
  createPlay,
  editPlay,
  getPlayCover,
  getPlays,
  putPlayCover,
  removePlay,
  removePlayCover,
  type ManagedPlay,
  type PlayAction,
  type PlayCategory,
  type PlayStatus
} from "@/api/closet/plays";
import { useCurrentPermissions } from "@/composables/useCurrentPermissions";
import { message } from "@/utils/message";
import ClosetUnavailable from "../ClosetUnavailable.vue";
import PresetImage from "../PresetImage.vue";
import { formatTime, useClosetRequest } from "../useClosetRequest";
import Categories from "./Categories.vue";
import PlayFields from "./PlayFields.vue";
import Usage from "./Usage.vue";
import {
  hiddenReason,
  imageProblem,
  oneLine,
  playChanges,
  playForm,
  playProblem,
  type PlayForm
} from "./playLogic";

defineOptions({ name: "ClosetPlays" });

const statuses: Record<PlayStatus, string> = {
  DRAFT: "草稿",
  LISTED: "已上架",
  UNLISTED: "已下架"
};
const statusTypes: Record<PlayStatus, "info" | "success" | "warning"> = {
  DRAFT: "info",
  LISTED: "success",
  UNLISTED: "warning"
};
const actions: Record<PlayAction, string> = {
  LIST: "上架",
  UNLIST: "下架",
  REMOVE: "移除"
};
const size = 48;

const { can } = useCurrentPermissions();
const canWrite = computed(() => can("closet:plays:write"));
const request = useClosetRequest();
const categoryPanel = ref<InstanceType<typeof Categories>>();
const categories = ref<PlayCategory[]>([]);
const usage = ref(false);
let active = true;

// ── 列表 ──
const status = ref<PlayStatus>();
const category = ref<string>();
const query = ref("");
const page = ref(1);
const total = ref(0);
const plays = ref<ManagedPlay[]>([]);
const selection = ref<string[]>([]);
const busy = ref(false);

function refresh(reset = false) {
  if (reset) page.value = 1;
  selection.value = [];
  return request.run(
    () =>
      getPlays({
        page: page.value - 1,
        size,
        status: status.value || undefined,
        category: category.value || undefined,
        q: query.value.trim() || undefined
      }),
    ({ data }) => {
      plays.value = data.items;
      total.value = data.total;
      if (page.value > 1 && data.items.length === 0) {
        page.value = Math.max(1, Math.ceil(data.total / size));
        void refresh();
      }
    }
  );
}
async function refreshAll() {
  await Promise.all([refresh(), categoryPanel.value?.refresh()]);
}
function showError(error: unknown, fallback = "操作失败，请重试") {
  const response = (error as { response?: { data?: { message?: string } } })
    ?.response;
  message(response?.data?.message || fallback, { type: "error" });
}
async function confirm(text: string, title: string, button: string) {
  try {
    await ElMessageBox.confirm(text, title, {
      type: "warning",
      confirmButtonText: button,
      cancelButtonText: "取消"
    });
    return true;
  } catch {
    return false;
  }
}
const actionNotes: Record<PlayAction, string> = {
  LIST: "上架后会出现在用户的百变魔镜里。请先用鱼搭管理员账号试过效果。",
  UNLIST: "下架后用户马上看不到，也不能再开始；正在玩的会用完这一次。",
  REMOVE: "移除后不再出现在任何列表里，也不能再上架。正在玩的会用完这一次。"
};
async function batch(action: PlayAction) {
  const ids = [...selection.value];
  if (
    busy.value ||
    !ids.length ||
    !(await confirm(
      actionNotes[action],
      `${actions[action]} ${ids.length} 个玩法`,
      actions[action]
    ))
  )
    return;
  busy.value = true;
  try {
    const { data } = await batchPlays(ids, action);
    message(`已更新 ${data.updated} 个玩法`, { type: "success" });
    await refreshAll();
  } catch (error) {
    showError(error);
  } finally {
    busy.value = false;
  }
}

// ── 新建与编辑共用一个抽屉；封面在建好草稿后再传 ──
const drawer = ref(false);
const selected = ref<ManagedPlay>();
const form = ref<PlayForm>(emptyForm());
const formError = computed(() => playProblem(form.value));
const dirty = computed(
  () =>
    !selected.value ||
    Object.keys(playChanges(selected.value, form.value)).length > 0
);
const fileInput = ref<HTMLInputElement>();
function emptyForm(): PlayForm {
  const first =
    categories.value.find(item => item.enabled) ?? categories.value[0];
  return {
    name: "",
    category: category.value || first?.key || "",
    prompt: "",
    hint: "",
    restoreFace: true,
    selfPhoto: false,
    sort: 0,
    status: "DRAFT",
    startsAtMs: null,
    endsAtMs: null
  };
}
function openCreate() {
  selected.value = undefined;
  form.value = emptyForm();
  drawer.value = true;
}
function openEdit(row: ManagedPlay) {
  selected.value = row;
  form.value = playForm(row);
  drawer.value = true;
}
async function closeDrawer(done: () => void) {
  if (busy.value) return;
  const unsaved = selected.value
    ? canWrite.value && dirty.value
    : !!(form.value.name || form.value.prompt);
  if (
    !unsaved ||
    (await confirm("刚才的修改还没有保存。", "不保存就关闭？", "不保存"))
  )
    done();
}
async function save() {
  if (formError.value || busy.value) return;
  const row = selected.value;
  const edit = row ? playChanges(row, form.value) : undefined;
  if (
    edit?.status === "LISTED" &&
    !(await confirm(actionNotes.LIST, "上架这个玩法", "上架"))
  )
    return;
  busy.value = true;
  try {
    if (row) {
      await editPlay(row.id, edit!);
      if (!active) return;
      drawer.value = false;
      message("已保存", { type: "success" });
    } else {
      const { data } = await createPlay({
        name: oneLine(form.value.name),
        category: form.value.category,
        prompt: oneLine(form.value.prompt),
        hint: oneLine(form.value.hint),
        restoreFace: form.value.restoreFace,
        selfPhoto: form.value.selfPhoto
      });
      if (!active) return;
      openEdit(data);
      message("草稿已建好，可以接着传封面", { type: "success" });
    }
    await refreshAll();
  } catch (error) {
    showError(error);
  } finally {
    busy.value = false;
  }
}
/** 封面单独保存，不动表单里还没保存的修改。 */
async function changeCover(
  operation: () => Promise<{ data: ManagedPlay }>,
  text: string
) {
  busy.value = true;
  try {
    const { data } = await operation();
    if (!active) return;
    selected.value = data;
    message(text, { type: "success" });
    await refresh();
  } catch (error) {
    showError(error);
  } finally {
    busy.value = false;
  }
}
async function chooseFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  const row = selected.value;
  if (!file || !row || busy.value) return;
  const problem = imageProblem(file);
  if (problem) {
    message(problem, { type: "warning" });
    return;
  }
  await changeCover(() => putPlayCover(row.id, file), "封面已更新");
}
async function dropCover() {
  const row = selected.value;
  if (
    !row ||
    busy.value ||
    !(await confirm("移除后，用户看到的是自带插画。", "移除封面", "移除"))
  )
    return;
  await changeCover(() => removePlayCover(row.id), "封面已移除");
}
async function removeSelected() {
  const row = selected.value;
  if (
    !row ||
    busy.value ||
    !(await confirm(actionNotes.REMOVE, `移除「${row.name}」`, "移除"))
  )
    return;
  busy.value = true;
  try {
    await removePlay(row.id);
    if (!active) return;
    drawer.value = false;
    message("已移除", { type: "success" });
    await refreshAll();
  } catch (error) {
    showError(error);
  } finally {
    busy.value = false;
  }
}

function changeCategories(items: PlayCategory[]) {
  categories.value = items;
  if (category.value && !items.some(item => item.key === category.value)) {
    category.value = undefined;
    void refresh(true);
  }
}
onMounted(() => void refresh());
onBeforeUnmount(() => {
  active = false;
});
</script>

<template>
  <main class="play-page">
    <ClosetUnavailable v-if="request.unavailable.value" />
    <template v-else>
      <el-alert type="info" :closable="false" show-icon>
        <template #title>这里管理用户端“百变魔镜”里能选的玩法</template>
        用户打开镜头，点一个玩法，画面里的自己就会变样，比如换发型、换场景。草稿和已下架的只有鱼搭管理员账号能在百变魔镜里看到，上架前先用它试一下。
      </el-alert>

      <Categories
        ref="categoryPanel"
        :can-write="canWrite"
        @change="changeCategories"
      />

      <section>
        <el-form inline class="filters" @submit.prevent="refresh(true)">
          <el-form-item label="状态">
            <el-select
              v-model="status"
              clearable
              placeholder="全部状态"
              @change="refresh(true)"
            >
              <el-option
                v-for="(label, value) in statuses"
                :key="value"
                :label="label"
                :value="value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="分类">
            <el-select
              v-model="category"
              clearable
              placeholder="全部分类"
              @change="refresh(true)"
            >
              <el-option
                v-for="item in categories"
                :key="item.key"
                :label="item.enabled ? item.name : `${item.name}（已停用）`"
                :value="item.key"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="名称">
            <el-input
              v-model="query"
              clearable
              placeholder="搜索名称"
              @clear="refresh(true)"
            />
          </el-form-item>
          <el-button native-type="submit">搜索</el-button>
        </el-form>

        <div class="actions">
          <el-button v-if="canWrite" type="primary" @click="openCreate"
            >新增玩法</el-button
          >
          <el-button @click="usage = true">看用量</el-button>
          <template v-if="canWrite">
            <span class="muted">已选 {{ selection.length }} 个</span>
            <el-button
              :disabled="busy || !plays.length"
              @click="
                selection =
                  selection.length === plays.length
                    ? []
                    : plays.map(row => row.id)
              "
              >{{
                plays.length && selection.length === plays.length
                  ? "取消全选"
                  : "全选本页"
              }}</el-button
            >
            <el-button
              v-for="(label, value) in actions"
              :key="value"
              :type="value === 'REMOVE' ? 'danger' : undefined"
              plain
              :disabled="busy || !selection.length"
              @click="batch(value)"
              >{{ label }}</el-button
            >
          </template>
        </div>
        <el-alert
          v-if="request.errorMessage.value"
          :title="request.errorMessage.value"
          type="error"
          :closable="false"
        />
        <el-empty
          v-if="!plays.length && !request.loading.value"
          description="没有符合条件的玩法"
        />
        <el-checkbox-group
          v-model="selection"
          v-loading="request.loading.value"
          class="play-grid"
        >
          <article v-for="row in plays" :key="row.id" class="play-card">
            <el-button
              text
              class="card-link"
              :aria-label="`${canWrite ? '编辑' : '查看'} ${row.name}`"
              @click="openEdit(row)"
            >
              <PresetImage
                v-if="row.hasCover"
                :key="`${row.id}-${row.coverVersion}`"
                :label="row.name"
                :load="() => getPlayCover(row.id)"
              />
              <span v-else class="no-image">没有封面<br />用自带插画</span>
            </el-button>
            <div class="card-meta">
              <strong>{{ row.name }}</strong>
              <div class="tags">
                <el-tag size="small" :type="statusTypes[row.status]">{{
                  statuses[row.status]
                }}</el-tag>
                <el-tag v-if="hiddenReason(row)" size="small" type="warning">{{
                  hiddenReason(row)
                }}</el-tag>
              </div>
              <span class="muted"
                >{{ row.categoryName }} · 用过 {{ row.tryCount }} 次</span
              >
              <span class="muted"
                >原脸{{ row.restoreFace ? "开" : "关" }} · 本人照片{{
                  row.selfPhoto ? "开" : "关"
                }}</span
              >
              <el-checkbox
                v-if="canWrite"
                :value="row.id"
                :aria-label="`选择 ${row.name}`"
                >选择</el-checkbox
              >
            </div>
          </article>
        </el-checkbox-group>
        <el-pagination
          v-if="total > size"
          v-model:current-page="page"
          :page-size="size"
          :total="total"
          layout="prev, pager, next"
          @current-change="refresh()"
        />
      </section>
    </template>

    <Usage v-model="usage" />
    <input
      ref="fileInput"
      type="file"
      accept="image/png,image/jpeg,image/webp"
      hidden
      @change="chooseFile"
    />

    <el-drawer
      v-model="drawer"
      :title="selected ? selected.name : '新增玩法'"
      size="min(100%, 560px)"
      :before-close="closeDrawer"
    >
      <template v-if="selected">
        <div class="cover-row">
          <div class="cover">
            <PresetImage
              v-if="selected.hasCover"
              :key="`${selected.id}-${selected.coverVersion}`"
              :label="selected.name"
              :load="() => getPlayCover(selected!.id)"
            />
            <span v-else class="no-image">没有封面<br />用自带插画</span>
          </div>
          <div class="cover-side">
            <strong>封面</strong>
            <span class="muted"
              >竖图，3:4 最合适。PNG、JPEG 或 WebP，最大 20
              MB。选好图片立即生效。</span
            >
            <div v-if="canWrite" class="actions">
              <el-button :disabled="busy" @click="fileInput?.click()">{{
                selected.hasCover ? "换封面" : "传封面"
              }}</el-button>
              <el-button
                v-if="selected.hasCover"
                :disabled="busy"
                @click="dropCover"
                >移除封面</el-button
              >
            </div>
            <span class="muted"
              >用过 {{ selected.tryCount }} 次 · 更新于
              {{ formatTime(selected.updatedAtMs) }}</span
            >
          </div>
        </div>
      </template>
      <p v-else class="muted intro">先存成草稿，用户看不到；存好后再传封面。</p>

      <el-form
        label-position="top"
        :disabled="!canWrite"
        @submit.prevent="save"
      >
        <PlayFields v-model="form" :categories="categories" />
        <template v-if="selected">
          <div class="form-grid">
            <el-form-item label="状态">
              <el-select v-model="form.status">
                <el-option
                  v-for="(label, value) in statuses"
                  :key="value"
                  :label="label"
                  :value="value"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="排序（小的在前）">
              <el-input-number v-model="form.sort" :precision="0" />
            </el-form-item>
            <el-form-item label="开始展示（不填即上架就展示）">
              <el-date-picker
                v-model="form.startsAtMs"
                type="datetime"
                value-format="x"
                placeholder="不限"
              />
            </el-form-item>
            <el-form-item label="结束展示（不填即一直展示）">
              <el-date-picker
                v-model="form.endsAtMs"
                type="datetime"
                value-format="x"
                placeholder="不限"
              />
            </el-form-item>
          </div>
        </template>
      </el-form>
      <template v-if="canWrite" #footer>
        <div class="footer">
          <el-button
            v-if="selected"
            type="danger"
            plain
            :disabled="busy"
            class="remove"
            @click="removeSelected"
            >移除</el-button
          >
          <span v-if="formError" class="muted">{{ formError }}</span>
          <el-button
            type="primary"
            :disabled="!!formError || !dirty"
            :loading="busy"
            @click="save"
            >{{ selected ? "保存" : "存成草稿" }}</el-button
          >
        </div>
      </template>
    </el-drawer>
  </main>
</template>

<style scoped>
.play-page {
  --preset-image-ratio: 3 / 4;

  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
}

.muted {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.intro {
  margin: 0 0 16px;
}

.filters :deep(.el-select) {
  min-width: 130px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-block: 12px;
}

.actions .el-button {
  margin-left: 0;
}

.play-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 12px;

  /* el-checkbox-group 自带 font-size: 0; line-height: 0，这里恢复正常排版。 */
  font-size: var(--el-font-size-base);
  line-height: 1.5;
}

.play-card {
  overflow: hidden;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--el-border-radius-base);
}

.card-link {
  display: block;
  width: 100%;
  height: auto;
  padding: 0;
}

.card-link :deep(> span) {
  display: block;
  width: 100%;
}

.no-image {
  display: grid;
  place-content: center;
  aspect-ratio: 3 / 4;
  font-size: 13px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
  text-align: center;
  background: var(--el-fill-color-light);
}

.card-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
  padding: 10px 12px 12px;
}

.card-meta strong {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  overflow-wrap: anywhere;
}

.card-meta .muted {
  font-size: 12px;
}

.card-meta .el-checkbox {
  height: 24px;
  margin-right: 0;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.el-pagination {
  margin-top: 12px;
}

.cover-row {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  gap: 16px;
  margin-bottom: 20px;
}

.cover {
  overflow: hidden;
  border-radius: var(--el-border-radius-base);
}

.cover-side {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-start;
}

.cover-side .actions {
  margin-block: 0;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 0 12px;
}

.form-grid :deep(.el-date-editor) {
  width: 100%;
}

.footer {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: flex-end;
}

.footer .remove {
  margin-right: auto;
}
</style>
