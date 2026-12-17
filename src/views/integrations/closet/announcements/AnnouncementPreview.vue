<script setup lang="ts">
import { computed } from "vue";
import {
  LEVEL_LABEL,
  SLOT_LABEL,
  type AnnouncementAction,
  type AnnouncementLevel,
  type AnnouncementSlot
} from "@/api/closet/announcements";

// 手机框预览：样子与鱼搭用户端的真实组件一致（标题、摘要、正文纯文本，空行分段，“- ”开头为列表），不用 v-html。
const props = defineProps<{
  placement: AnnouncementSlot;
  title: string;
  summary: string;
  body: string;
  level: AnnouncementLevel;
  action: AnnouncementAction | null;
  closable: boolean;
  imageUrl: string;
}>();

type Block = { kind: "p"; text: string } | { kind: "ul"; items: string[] };
const blocks = computed<Block[]>(() =>
  props.body
    .split(/\n\s*\n/)
    .map(part => part.trim())
    .filter(Boolean)
    .map<Block>(part => {
      const lines = part.split("\n").map(line => line.trim());
      return lines.every(line => line.startsWith("- "))
        ? { kind: "ul", items: lines.map(line => line.slice(2)) }
        : { kind: "p", text: part };
    })
);
const heading = computed(() => props.title.trim() || "公告标题");
const lead = computed(() => {
  const summary = props.summary.trim();
  if (summary) return summary;
  const first = blocks.value.find(
    (block): block is Extract<Block, { kind: "p" }> => block.kind === "p"
  );
  const text = first?.text ?? "";
  return text.length > 40 ? `${text.slice(0, 40)}…` : text;
});
const tag = computed(() =>
  props.level === "INFO" ? "" : LEVEL_LABEL[props.level]
);
const buttonText = computed(() => props.action?.text.trim() || "去看看");
</script>

<template>
  <div class="phone">
    <div class="phone-caption">{{ SLOT_LABEL[placement] }}</div>
    <div class="screen" :class="{ dim: placement === 'POPUP' }">
      <div class="status-bar" />
      <template v-if="placement === 'LOGIN'">
        <div class="auth-title">登录鱼搭</div>
        <div class="fake-input" />
        <div class="fake-input" />
        <div class="fake-button">登录</div>
        <div class="login-card">
          <span v-if="tag" class="tag" :class="`lv-${level}`">{{ tag }}</span>
          <strong>{{ heading }}</strong>
          <p v-if="lead">{{ lead }}</p>
          <p v-if="blocks.length" class="expand">展开全文</p>
        </div>
      </template>
      <template v-else>
        <div
          v-if="placement === 'TOP_BAR'"
          class="top-bar"
          :class="`lv-${level}`"
        >
          <span v-if="tag" class="tag">{{ tag }}</span>
          <span class="top-title">{{ heading }}</span>
          <span v-if="closable" class="close">×</span>
        </div>
        <div class="app-header">今天</div>
        <div
          v-if="placement === 'TODAY_BANNER' || placement === 'TRY_BANNER'"
          class="banner"
        >
          <img v-if="imageUrl" :src="imageUrl" alt="" />
          <div v-else class="thumb" />
          <div class="banner-text">
            <div class="banner-title">
              <span v-if="tag" class="tag" :class="`lv-${level}`">{{
                tag
              }}</span>
              {{ heading }}
            </div>
            <div class="banner-lead">{{ lead }}</div>
          </div>
          <span v-if="closable" class="close">×</span>
        </div>
        <div v-if="placement === 'INBOX'" class="inbox-row">
          <span class="dot" />
          <div class="banner-text">
            <div class="banner-title">
              <span v-if="tag" class="tag" :class="`lv-${level}`">{{
                tag
              }}</span>
              {{ heading }}
            </div>
            <div class="banner-lead">{{ lead }}</div>
          </div>
        </div>
        <div v-if="placement !== 'POPUP'" class="placeholder-card" />
        <div v-if="placement !== 'POPUP'" class="placeholder-card short" />
        <div v-if="placement === 'POPUP'" class="popup">
          <img v-if="imageUrl" :src="imageUrl" alt="" />
          <span v-if="tag" class="tag" :class="`lv-${level}`">{{ tag }}</span>
          <strong>{{ heading }}</strong>
          <template v-for="(block, index) in blocks" :key="index">
            <p v-if="block.kind === 'p'">{{ block.text }}</p>
            <ul v-else>
              <li v-for="(line, row) in block.items" :key="row">{{ line }}</li>
            </ul>
          </template>
          <div v-if="action" class="fake-button">{{ buttonText }}</div>
          <div class="know">知道了</div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.phone {
  width: 260px;
  margin: 0 auto;
}

.phone-caption {
  margin-bottom: 8px;
  font-size: 12px;
  text-align: center;
  color: var(--el-text-color-secondary);
}

.screen {
  position: relative;
  box-sizing: border-box;
  min-height: 460px;
  padding: 0 12px 16px;
  overflow: hidden;
  font-size: 12px;
  background: #fff;
  border: 6px solid #1f2329;
  border-radius: 28px;
}

.screen.dim::after {
  position: absolute;
  inset: 0;
  pointer-events: none;
  content: "";
  background: rgb(0 0 0 / 35%);
}

.status-bar {
  height: 22px;
}

.app-header {
  padding: 8px 0;
  font-size: 15px;
  font-weight: 600;
  color: #1f2329;
}

.top-bar {
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 6px 10px;
  margin: 0 -12px;
  color: #1f2329;
  background: #eef4ff;
}

.top-bar.lv-IMPORTANT {
  background: #fff4e5;
}

.top-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.close {
  color: #8b929c;
}

.banner,
.inbox-row {
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 56px;
  padding: 6px 8px;
  margin-bottom: 8px;
  background: #f5f6f8;
  border-radius: 10px;
}

.banner img,
.thumb {
  flex: none;
  width: 44px;
  height: 44px;
  object-fit: cover;
  background: #dfe3ea;
  border-radius: 8px;
}

.banner-text {
  flex: 1;
  min-width: 0;
}

.banner-title {
  overflow: hidden;
  font-weight: 600;
  color: #1f2329;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.banner-lead {
  overflow: hidden;
  color: #6b7280;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dot {
  flex: none;
  width: 8px;
  height: 8px;
  background: #f56c6c;
  border-radius: 50%;
}

.placeholder-card {
  height: 84px;
  margin-bottom: 8px;
  background: #f0f1f4;
  border-radius: 10px;
}

.placeholder-card.short {
  height: 56px;
}

.tag {
  display: inline-block;
  padding: 0 5px;
  margin-right: 4px;
  font-size: 10px;
  line-height: 16px;
  color: #3488e8;
  background: #e6f0fd;
  border-radius: 4px;
}

.tag.lv-IMPORTANT,
.lv-IMPORTANT .tag {
  color: #c77700;
  background: #ffe9c7;
}

.tag.lv-EVENT {
  color: #b4455f;
  background: #fde4ea;
}

.popup {
  position: absolute;
  inset: 70px 18px auto;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 340px;
  padding: 12px;
  overflow: hidden;
  color: #1f2329;
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 8px 24px rgb(0 0 0 / 25%);
}

.popup img {
  width: 100%;
  max-height: 110px;
  object-fit: cover;
  border-radius: 8px;
}

.popup p,
.popup ul {
  padding-left: 0;
  margin: 0;
  line-height: 1.6;
}

.popup ul {
  padding-left: 16px;
}

.know {
  padding: 6px 0;
  color: #6b7280;
  text-align: center;
}

.fake-button {
  padding: 7px 0;
  color: #fff;
  text-align: center;
  background: #3488e8;
  border-radius: 8px;
}

.auth-title {
  margin: 18px 0 14px;
  font-size: 16px;
  font-weight: 600;
  color: #1f2329;
}

.fake-input {
  height: 32px;
  margin-bottom: 10px;
  background: #f0f1f4;
  border-radius: 8px;
}

.login-card {
  padding: 10px;
  margin-top: 16px;
  color: #1f2329;
  background: #f5f6f8;
  border-radius: 10px;
}

.login-card p {
  margin: 4px 0 0;
  color: #6b7280;
}

.login-card .expand {
  color: #3488e8;
}
</style>
