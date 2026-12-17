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
// 摘要没填时取正文第一段，横幅截 40 字，消息中心截 60 字。
const firstParagraph = computed(
  () =>
    blocks.value.find(
      (block): block is Extract<Block, { kind: "p" }> => block.kind === "p"
    )?.text ?? ""
);
const cut = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max)}…` : text;
const lead = computed(() =>
  cut(props.summary.trim() || firstParagraph.value, 40)
);
const inboxLead = computed(() =>
  cut(props.summary.trim() || firstParagraph.value, 60)
);
const tag = computed(() =>
  props.level === "INFO" ? "" : LEVEL_LABEL[props.level]
);
const buttonText = computed(() => props.action?.text.trim() || "去看看");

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

      <!-- 打开弹窗：背景是简化的今天页，盖遮罩，中间是弹窗卡片 -->
      <template v-if="placement === 'POPUP'">
        <div class="app-top">
          <span class="logo" /><span class="dots"><i /><i /><i /></span>
        </div>
        <div class="grey tall" />
        <div class="grey" />
        <div class="grey short" />
        <div class="mask" />
        <div class="popup">
          <div class="p-scroll">
            <img v-if="imageUrl" class="p-image" :src="imageUrl" alt="" />
            <div v-else class="p-band">
              <span class="p-badge"
                ><svg
                  :class="'glyph'"
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path v-for="d in glyphPaths" :key="d" :d="d" /></svg
              ></span>
            </div>
            <div class="p-text">
              <div class="p-meta">
                <span v-if="tag" class="tag" :class="`lv-${level}`">{{
                  tag
                }}</span
                ><span class="day">今天</span>
              </div>
              <h2 class="p-title">{{ heading }}</h2>
              <template v-for="(block, index) in blocks" :key="index">
                <p v-if="block.kind === 'p'" class="p-para">{{ block.text }}</p>
                <ul v-else class="p-list">
                  <li v-for="(line, row) in block.items" :key="row">
                    {{ line }}
                  </li>
                </ul>
              </template>
            </div>
          </div>
          <div class="p-actions">
            <div v-if="action" class="btn primary">{{ buttonText }}</div>
            <div class="btn" :class="action ? 'text' : 'primary'">知道了</div>
          </div>
          <span class="p-x"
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
      </template>

      <!-- 顶部横幅：顶栏下方悬浮的居中圆角条 -->
      <template v-else-if="placement === 'TOP_BAR'">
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

      <!-- 今天页、试穿页横幅 -->
      <template
        v-else-if="placement === 'TODAY_BANNER' || placement === 'TRY_BANNER'"
      >
        <div class="page-title">
          {{ placement === "TODAY_BANNER" ? "今天" : "试穿" }}
        </div>
        <div class="track">
          <div class="card">
            <img v-if="imageUrl" class="thumb" :src="imageUrl" alt="" />
            <span v-else class="thumb ph"
              ><svg
                :class="'glyph'"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path v-for="d in glyphPaths" :key="d" :d="d" /></svg
            ></span>
            <span class="copy">
              <span class="c-title"
                ><span v-if="tag" class="tag" :class="`lv-${level}`">{{
                  tag
                }}</span
                ><b>{{ heading }}</b></span
              >
              <small v-if="lead">{{ lead }}</small>
            </span>
            <span v-if="closable" class="c-x"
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
            <svg
              v-else
              class="arrow c-arrow"
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M9 5l7 7-7 7" />
            </svg>
          </div>
          <div class="card next" />
        </div>
        <div class="bars"><i class="on" /><i /><i /></div>
        <div class="grey tall" />
        <div class="grey" />
        <div class="grey short" />
      </template>

      <!-- 登录页：简化表单，顶部居中悬浮一条 -->
      <template v-else-if="placement === 'LOGIN'">
        <div class="login-pill" :class="{ important: level === 'IMPORTANT' }">
          <span class="l-icon"
            ><svg
              :class="'glyph'"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path v-for="d in glyphPaths" :key="d" :d="d" /></svg
          ></span>
          <span class="l-title">{{ heading }}</span>
          <svg
            class="arrow"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
          <span v-if="closable" class="l-x"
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

.btn.text {
  color: var(--muted-strong);
}

/* 打开弹窗 */
.mask {
  position: absolute;
  inset: 0;
  background: rgb(0 0 0 / 40%);
}

.popup {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 2;
  display: flex;
  flex-direction: column;
  width: 300px;
  max-height: 520px;
  overflow: hidden;
  background: var(--surface);
  border-radius: 24px;
  box-shadow: 0 24px 60px -20px rgb(0 0 0 / 45%);
  transform: translate(-50%, -50%);
}

.p-scroll {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.p-image {
  display: block;
  width: 100%;
  max-height: 200px;
  object-fit: contain;
  background: var(--surface-alt);
}

.p-band {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 76px;
  color: var(--nt-fg);
  background: linear-gradient(to bottom, var(--nt-bg), var(--surface));
}

.p-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  background: var(--surface);
  border-radius: 50%;
}

.p-text {
  padding: 14px 22px 8px;
}

.p-meta {
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 18px;
}

.p-title {
  margin: 8px 0 10px;
  font-size: 19px;
  font-weight: 650;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.p-para {
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.75;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.p-list {
  padding: 0;
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.75;
  list-style: none;
}

.p-list li {
  position: relative;
  padding-left: 16px;
  overflow-wrap: anywhere;
}

.p-list li::before {
  position: absolute;
  top: 0.75em;
  left: 2px;
  width: 6px;
  height: 6px;
  margin-top: -3px;
  content: "";
  background: var(--muted-subtle);
  border-radius: 50%;
}

.p-actions {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 4px;
  padding: 12px 22px 20px;
}

.p-x {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  color: var(--ink);
  background: color-mix(in srgb, var(--surface) 72%, transparent);
  border-radius: 50%;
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

/* 今天、试穿横幅 */
.track {
  display: flex;
  gap: 10px;
  overflow: hidden;
}

.card {
  display: flex;
  flex: 0 0 calc(100% - 28px);
  gap: 12px;
  align-items: center;
  box-sizing: border-box;
  min-width: 0;
  height: 76px;
  padding: 0 12px 0 10px;
  overflow: hidden;
  background: var(--surface);
  border-radius: 16px;
  box-shadow: 0 0 0 1px var(--line);
}

.card.next {
  padding: 0;
}

.thumb {
  flex: none;
  width: 56px;
  height: 56px;
  object-fit: cover;
  background: var(--surface-alt);
  border-radius: 12px;
}

.thumb.ph {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--nt-fg);
  background: var(--nt-bg);
}

.copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.c-title {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
}

.c-title b {
  min-width: 0;
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.copy small {
  overflow: hidden;
  font-size: 13px;
  line-height: 1.3;
  color: var(--muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.c-x {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: var(--muted);
}

.arrow {
  flex: none;
  color: var(--muted-subtle);
}

.bars {
  display: flex;
  gap: 2px;
  justify-content: center;
  margin: 6px 0 14px;
}

.bars i {
  width: 14px;
  height: 3px;
  background: var(--line);
  border-radius: 2px;
}

.bars i.on {
  width: 22px;
  background: var(--ink);
}

/* 登录页 */
.login-pill {
  position: absolute;
  top: 34px;
  left: 50%;
  z-index: 2;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  width: max-content;
  max-width: calc(100% - 24px);
  height: 40px;
  padding: 0 12px 0 6px;
  color: var(--ink);
  background: color-mix(in srgb, var(--surface) 86%, transparent);
  border-radius: 20px;
  box-shadow:
    0 0 0 1px var(--line),
    0 10px 28px -14px #00000040;
  transform: translateX(-50%);
}

.login-pill.important {
  background: color-mix(in srgb, var(--warning-bg) 92%, transparent);
}

.login-pill .arrow {
  margin-left: 8px;
}

.l-icon {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-right: 8px;
  color: var(--nt-fg);
  background: var(--nt-bg);
  border-radius: 50%;
}

.l-title {
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.l-x {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 40px;
  margin-right: -12px;
  margin-left: 4px;
  color: var(--muted);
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
