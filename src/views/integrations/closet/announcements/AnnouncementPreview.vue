<script setup lang="ts">
import { computed } from "vue";
import {
  LEVEL_LABEL,
  SLOT_LABEL,
  type AnnouncementAction,
  type AnnouncementLevel,
  type AnnouncementSlot
} from "@/api/closet/announcements";

// 手机框预览：照鱼搭用户端新版公告组件（src/announcements/）画的静态样子，不做动画；用户端外观改了要同步这里。
// 正文纯文本，不用 v-html（空行分段，“- ”开头为列表）。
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
// 摘要没填时取正文第一段，消息中心截 60 字；横幅只显示标题。
const firstParagraph = computed(
  () =>
    blocks.value.find(
      (block): block is Extract<Block, { kind: "p" }> => block.kind === "p"
    )?.text ?? ""
);
const cut = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max)}…` : text;
const inboxLead = computed(() =>
  cut(props.summary.trim() || firstParagraph.value, 60)
);
const tag = computed(() =>
  props.level === "INFO" ? "" : LEVEL_LABEL[props.level]
);

// 级别图标（与用户端 NoticeGlyph 同款路径）：一般是喇叭，新功能是闪光星，活动是礼盒，重要是圆形感叹号。
const GLYPHS: Record<AnnouncementLevel, string[]> = {
  INFO: [
    "M4 10v4a1 1 0 0 0 1 1h2.2L14 19.5V4.5L7.2 9H5a1 1 0 0 0-1 1z",
    "M17.5 9.2a4 4 0 0 1 0 5.6"
  ],
  FEATURE: [
    "M11 3c.6 4.6 2.6 6.6 7 7.2-4.4.6-6.4 2.6-7 7.2-.6-4.6-2.6-6.6-7-7.2C8.4 9.6 10.4 7.6 11 3z",
    "M19 15v4M17 17h4"
  ],
  EVENT: [
    "M4 11h16v9H4z",
    "M3 7h18v4H3z",
    "M12 7v13",
    "M12 7c-.8-3-5-3.4-5-1.4 0 1.2 2.4 1.4 5 1.4zM12 7c.8-3 5-3.4 5-1.4 0 1.2-2.4 1.4-5 1.4z"
  ],
  IMPORTANT: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", "M12 7.5v5.5M12 16.6h.01"]
};
const glyphPaths = computed(() => GLYPHS[props.level] ?? GLYPHS.INFO);
</script>

<template>
  <div class="phone" :data-notice-level="level">
    <div class="phone-caption">{{ SLOT_LABEL[placement] }}</div>
    <div class="screen">
      <div class="status-bar" />

      <!-- 顶部横幅：顶栏下方悬浮的居中圆角条，只显示标题 -->
      <template v-if="placement === 'TOP_BAR'">
        <div class="app-top">
          <span class="logo" /><span class="dots"><i /><i /><i /></span>
        </div>
        <div class="ticker" :class="{ important: level === 'IMPORTANT' }">
          <svg
            :class="'glyph t-glyph'"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path v-for="d in glyphPaths" :key="d" :d="d" />
          </svg>
          <span class="t-title">{{ heading }}</span>
          <span v-if="closable" class="t-x"
            ><svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" /></svg
          ></span>
        </div>
        <div class="grey tall" style="margin-top: 52px" />
        <div class="grey" />
        <div class="grey short" />
      </template>

      <!-- 登录页横幅：样子与顶部横幅一致，悬浮在表单上方 -->
      <template v-else-if="placement === 'LOGIN'">
        <div class="ticker login" :class="{ important: level === 'IMPORTANT' }">
          <svg
            :class="'glyph t-glyph'"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path v-for="d in glyphPaths" :key="d" :d="d" />
          </svg>
          <span class="t-title">{{ heading }}</span>
          <span v-if="closable" class="t-x"
            ><svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" /></svg
          ></span>
        </div>
        <div class="auth-title">登录鱼搭</div>
        <div class="fake-input" />
        <div class="fake-input" />
        <div class="btn primary">登录</div>
      </template>

      <!-- 消息中心 -->
      <template v-else>
        <div class="page-title">公告</div>
        <div class="inbox-card unread">
          <span class="i-copy">
            <span class="i-meta"
              ><span v-if="tag" class="tag" :class="`lv-${level}`">{{
                tag
              }}</span
              ><span class="day">今天</span><i class="dot"
            /></span>
            <span class="i-title">{{ heading }}</span>
            <span v-if="inboxLead" class="i-summary">{{ inboxLead }}</span>
          </span>
          <img v-if="imageUrl" class="i-thumb" :src="imageUrl" alt="" />
        </div>
        <div class="inbox-card ghost">
          <span class="i-copy"><i class="bar w30" /><i class="bar w70" /></span>
        </div>
        <div class="inbox-card ghost">
          <span class="i-copy"><i class="bar w30" /><i class="bar w50" /></span>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* 用户端浅色主题的同名变量（鱼搭 src/style.css），不依赖 Element Plus 主题。 */
.phone {
  --ink: #111;
  --muted: #6b6b6b;
  --muted-strong: #3d3d3d;
  --muted-subtle: #9b9b9b;
  --line: #e7e7e4;
  --surface: #fff;
  --surface-alt: #f3f3f1;
  --paper: #fafaf9;
  --brand: #3b6cf6;
  --accent-soft: #edf2fe;
  --mint: #2f7d5b;
  --warning-bg: #faf6ee;
  --warning: #8a6418;
  --action-bg: #111;
  --action-fg: #fff;
  --nt-bg: var(--surface-alt);
  --nt-fg: var(--muted-strong);

  zoom: 0.8;
  width: 372px;
  margin: 0 auto;
  font-family:
    "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
  color: var(--ink);
}

.phone[data-notice-level="FEATURE"] {
  --nt-bg: var(--accent-soft);
  --nt-fg: var(--brand);
}

.phone[data-notice-level="EVENT"] {
  --nt-bg: color-mix(in srgb, var(--mint) 12%, transparent);
  --nt-fg: var(--mint);
}

.phone[data-notice-level="IMPORTANT"] {
  --nt-bg: var(--warning-bg);
  --nt-fg: var(--warning);
}

.phone-caption {
  margin-bottom: 8px;
  font-size: 13px;
  text-align: center;
  color: var(--el-text-color-secondary);
}

.screen {
  position: relative;
  box-sizing: border-box;
  width: 372px;
  height: 640px;
  padding: 0 14px;
  overflow: hidden;
  font-size: 13px;
  background: var(--paper);
  border: 6px solid #1f2329;
  border-radius: 36px;
}

.status-bar {
  height: 26px;
}

.glyph {
  display: block;
  flex: none;
}

/* 背景示意 */
.app-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 40px;
}

.logo {
  width: 54px;
  height: 18px;
  background: var(--ink);
  border-radius: 6px;
  opacity: 0.85;
}

.dots {
  display: flex;
  gap: 6px;
}

.dots i {
  width: 24px;
  height: 24px;
  background: var(--surface-alt);
  border-radius: 50%;
}

.page-title {
  padding: 10px 2px 12px;
  font-size: 22px;
  font-weight: 700;
}

.grey {
  height: 96px;
  margin-bottom: 10px;
  background: var(--surface-alt);
  border-radius: 16px;
}

.grey.tall {
  height: 180px;
}

.grey.short {
  height: 60px;
}

/* 标签 */
.tag {
  display: inline-flex;
  flex: none;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  border-radius: 6px;
}

.tag.lv-FEATURE {
  color: var(--brand);
  background: var(--accent-soft);
}

.tag.lv-EVENT {
  color: var(--mint);
  background: color-mix(in srgb, var(--mint) 12%, transparent);
}

.tag.lv-IMPORTANT {
  color: var(--warning);
  background: var(--warning-bg);
}

.day {
  font-size: 12px;
  color: var(--muted);
}

/* 按钮 */
.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 46px;
  font-size: 15px;
  font-weight: 600;
  border-radius: 14px;
}

.btn.primary {
  color: var(--action-fg);
  background: var(--action-bg);
}

/* 顶部横幅 */
.ticker {
  position: absolute;
  top: 74px;
  left: 50%;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  width: calc(100% - 24px);
  height: 40px;
  color: var(--ink);
  background: color-mix(in srgb, var(--surface) 86%, transparent);
  border-radius: 20px;
  box-shadow:
    0 0 0 1px var(--line),
    0 10px 28px -14px #00000040;
  transform: translateX(-50%);
}

.ticker.important {
  background: color-mix(in srgb, var(--warning-bg) 92%, transparent);
}

.t-glyph {
  margin-left: 14px;
  color: var(--muted-strong);
}

.ticker.important .t-glyph {
  color: var(--warning);
}

.t-title {
  flex: 1;
  min-width: 0;
  padding: 0 8px;
  overflow: hidden;
  font-size: 13px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.t-x {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 40px;
  color: var(--muted);
}

/* 登录页横幅 */
.ticker.login {
  top: 34px;
}

.auth-title {
  margin: 120px 0 20px;
  font-size: 22px;
  font-weight: 700;
}

.fake-input {
  height: 46px;
  margin-bottom: 12px;
  background: var(--surface);
  border-radius: 14px;
  box-shadow: 0 0 0 1px var(--line);
}

/* 消息中心 */
.inbox-card {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  box-sizing: border-box;
  padding: 14px 16px;
  margin-bottom: 10px;
  background: var(--surface);
  border-radius: 18px;
  box-shadow: 0 0 0 1px var(--line);
}

.i-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.i-meta {
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 18px;
}

.dot {
  flex: none;
  width: 7px;
  height: 7px;
  margin-left: auto;
  background: var(--brand);
  border-radius: 50%;
}

.i-title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  font-size: 16px;
  font-weight: 650;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.i-summary {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  font-size: 13px;
  line-height: 1.5;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.i-thumb {
  flex: none;
  width: 64px;
  height: 64px;
  object-fit: cover;
  background: var(--surface-alt);
  border-radius: 12px;
}

.bar {
  display: block;
  height: 12px;
  background: var(--surface-alt);
  border-radius: 6px;
}

.bar.w30 {
  width: 30%;
}

.bar.w50 {
  width: 50%;
}

.bar.w70 {
  width: 70%;
}
</style>
