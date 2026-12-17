import { http } from "@/utils/http";
import type { ApiResponse } from "../user";
import type { Page } from "./management";

/** 鱼搭公告（鱼搭 docs/design/2026-12-17-公告：投放位置、曝光与阅读统计设计.md）。 */
export type AnnouncementSlot =
  | "POPUP"
  | "TOP_BAR"
  | "TODAY_BANNER"
  | "TRY_BANNER"
  | "LOGIN"
  | "INBOX";
export type AnnouncementFrequency =
  | "ONCE"
  | "DAILY"
  | "EVERY_OPEN"
  | "UNTIL_CLOSED";
export type AnnouncementLevel = "INFO" | "FEATURE" | "EVENT" | "IMPORTANT";
export type AnnouncementPublishState =
  | "DRAFT"
  | "TESTING"
  | "PUBLISHED"
  | "WITHDRAWN";
export type AnnouncementState =
  | "DRAFT"
  | "TESTING"
  | "SCHEDULED"
  | "LIVE"
  | "ENDED"
  | "WITHDRAWN";
export type AnnouncementPlatform = "MOBILE" | "DESKTOP" | "PWA" | "APP";

export type AnnouncementPlacement = {
  slot: AnnouncementSlot;
  frequency: AnnouncementFrequency | null;
};
export type AnnouncementAction = { text: string; url: string };
/** 受众条件；不认识的类型原样保留（unknown）。 */
export type AudienceCondition =
  | { type: "SIGNED_IN"; value: boolean }
  | { type: "REGISTERED_DAYS"; min?: number; max?: number }
  | { type: "PLATFORM"; in: AnnouncementPlatform[] }
  | { type: "MIN_WEB_VERSION"; value: string }
  | { type: "ENTITLED"; value: boolean }
  | { type: string; [key: string]: unknown };
export type AnnouncementAudience = {
  v: number;
  all: AudienceCondition[];
  testers: string[];
  [key: string]: unknown;
};
export type AnnouncementStatsBrief = {
  impressionUsers: number;
  readUsers: number;
  clickUsers: number;
  readRate: number | null;
  clickRate: number | null;
};
export type ClosetAnnouncement = {
  id: string;
  revision: number;
  contentVersion: number;
  title: string;
  summary: string | null;
  body?: string | null;
  level: AnnouncementLevel;
  hasImage: boolean;
  action: AnnouncementAction | null;
  closable: boolean;
  weight: number;
  startsAtMs: number;
  endsAtMs: number;
  publishState: AnnouncementPublishState;
  state: AnnouncementState;
  hideInInbox: boolean;
  placements: AnnouncementPlacement[];
  audience: AnnouncementAudience;
  createdBy: string | null;
  updatedBy: string | null;
  createdAtMs: number;
  updatedAtMs: number;
  publishedAtMs: number | null;
  stats?: AnnouncementStatsBrief;
};
export type AnnouncementPage = Page<ClosetAnnouncement> & {
  counts: Record<AnnouncementState, number>;
};
export type AnnouncementQuery = {
  page: number;
  size: number;
  state?: AnnouncementState;
  level?: AnnouncementLevel;
  slot?: AnnouncementSlot;
  q?: string;
};
/** 可写字段；PATCH 另带 revision 与 bumpContentVersion。 */
export type AnnouncementFields = {
  title: string;
  summary: string | null;
  body: string | null;
  level: AnnouncementLevel;
  action: AnnouncementAction | null;
  closable: boolean;
  weight: number;
  startsAtMs: number;
  endsAtMs: number;
  placements: AnnouncementPlacement[];
  audience: AnnouncementAudience;
};
export type AudienceCount = {
  accounts: number | null;
  approximate: boolean;
  capped: boolean;
};
export type AnnouncementSlotSetting = {
  slot: AnnouncementSlot;
  enabled: boolean;
  maxItems: number;
  defaultFrequency: AnnouncementFrequency;
  note: string | null;
  revision: number;
  updatedAtMs: number | null;
  liveCount: number;
};
export type AnnouncementStats = {
  contentVersion: number;
  versions: number[];
  totals: {
    impressions: number;
    impressionUsers: number;
    reads: number;
    readUsers: number;
    clicks: number;
    clickUsers: number;
    dismisses: number;
    dismissUsers: number;
    readRate: number | null;
    clickRate: number | null;
    dismissRate: number | null;
    anonymousImpressions: number;
    anonymousClicks: number;
  };
  daily: {
    day: string;
    impressions: number;
    reads: number;
    clicks: number;
    dismisses: number;
  }[];
  slots: {
    slot: AnnouncementSlot;
    impressions: number;
    impressionUsers: number;
    reads: number;
    clicks: number;
    dismisses: number;
    clickRate: number | null;
  }[];
  platforms: { platform: string; impressions: number }[];
};

export const SLOT_ORDER: AnnouncementSlot[] = [
  "POPUP",
  "TOP_BAR",
  "TODAY_BANNER",
  "TRY_BANNER",
  "LOGIN",
  "INBOX"
];
export const SLOT_LABEL: Record<AnnouncementSlot, string> = {
  POPUP: "打开弹窗",
  TOP_BAR: "全站顶部条",
  TODAY_BANNER: "今天页横幅",
  TRY_BANNER: "试穿页横幅",
  LOGIN: "登录页",
  INBOX: "消息中心"
};
export const SLOT_WHERE: Record<AnnouncementSlot, string> = {
  POPUP: "登录后进入主界面约 1.5 秒居中弹出，配图在上，带“知道了”",
  TOP_BAR: "主界面顶栏下方，所有已登录页面，一行标题，点开看详情",
  TODAY_BANNER: "“今天”页问候语下方，一张矮卡片：缩略图、标题、摘要",
  TRY_BANNER: "试穿页顶部，样子同今天页横幅",
  LOGIN: "登录、注册、找回密码页表单下方，只给未登录访客",
  INBOX: "处理中心“公告”分组、“我的 → 公告”与公告列表页，未读带红点"
};
/** 只有横幅类位置的条数可调（1～3）；弹窗、登录页固定 1，消息中心不限。 */
export const SLOT_MAX_EDITABLE: AnnouncementSlot[] = [
  "TOP_BAR",
  "TODAY_BANNER",
  "TRY_BANNER"
];
export const FREQUENCY_LABEL: Record<AnnouncementFrequency, string> = {
  ONCE: "只出现一次",
  DAILY: "每天最多一次",
  EVERY_OPEN: "每次打开",
  UNTIL_CLOSED: "直到关闭"
};
export const FREQUENCY_SHORT: Record<AnnouncementFrequency, string> = {
  ONCE: "只一次",
  DAILY: "每天一次",
  EVERY_OPEN: "每次打开",
  UNTIL_CLOSED: "直到关闭"
};
export const LEVEL_LABEL: Record<AnnouncementLevel, string> = {
  INFO: "一般",
  FEATURE: "新功能",
  EVENT: "活动",
  IMPORTANT: "重要"
};
export const STATE_LABEL: Record<AnnouncementState, string> = {
  DRAFT: "草稿",
  TESTING: "测试中",
  SCHEDULED: "待生效",
  LIVE: "进行中",
  ENDED: "已结束",
  WITHDRAWN: "已撤下"
};
export const PLATFORM_LABEL: Record<string, string> = {
  MOBILE: "手机网页",
  DESKTOP: "电脑网页",
  PWA: "已安装到桌面",
  APP: "原生应用",
  UNKNOWN: "未知"
};

const root = "/closet/announcements";
const item = (id: string) => `${root}/${encodeURIComponent(id)}`;

export const getClosetAnnouncements = (params: AnnouncementQuery) =>
  http.request<ApiResponse<AnnouncementPage>>("get", root, { params });
export const getClosetAnnouncement = (id: string) =>
  http.request<ApiResponse<ClosetAnnouncement>>("get", item(id));
export const createClosetAnnouncement = (data: AnnouncementFields) =>
  http.request<ApiResponse<ClosetAnnouncement>>("post", root, { data });
export const editClosetAnnouncement = (
  id: string,
  data: Partial<AnnouncementFields> & {
    revision: number;
    bumpContentVersion?: boolean;
  }
) => http.request<ApiResponse<ClosetAnnouncement>>("patch", item(id), { data });
export const testClosetAnnouncement = (id: string, revision: number) =>
  http.request<ApiResponse<ClosetAnnouncement>>("post", `${item(id)}/test`, {
    data: { revision }
  });
export const publishClosetAnnouncement = (id: string, revision: number) =>
  http.request<ApiResponse<ClosetAnnouncement>>("post", `${item(id)}/publish`, {
    data: { revision }
  });
export const withdrawClosetAnnouncement = (
  id: string,
  revision: number,
  removeFromInbox: boolean
) =>
  http.request<ApiResponse<ClosetAnnouncement>>(
    "post",
    `${item(id)}/withdraw`,
    {
      data: { revision, removeFromInbox }
    }
  );
export const deleteClosetAnnouncement = (id: string) =>
  http.request<void>("delete", item(id));
export const getClosetAnnouncementImage = (id: string) =>
  http.request<Blob>("get", `${item(id)}/image`, { responseType: "blob" });
export const putClosetAnnouncementImage = (id: string, file: File) =>
  http.request<ApiResponse<ClosetAnnouncement>>("put", `${item(id)}/image`, {
    data: file,
    headers: { "Content-Type": file.type },
    timeout: 60000
  });
export const removeClosetAnnouncementImage = (id: string) =>
  http.request<ApiResponse<ClosetAnnouncement>>("delete", `${item(id)}/image`);
export const getClosetAnnouncementStats = (
  id: string,
  params: { contentVersion?: number; from?: string; to?: string }
) =>
  http.request<ApiResponse<AnnouncementStats>>("get", `${item(id)}/stats`, {
    params
  });
export const countClosetAnnouncementAudience = (
  audience: AnnouncementAudience
) =>
  http.request<ApiResponse<AudienceCount>>("post", `${root}/audience-count`, {
    data: { audience }
  });
export const getClosetAnnouncementSlots = () =>
  http.request<ApiResponse<{ items: AnnouncementSlotSetting[] }>>(
    "get",
    `${root}/slots`
  );
export const putClosetAnnouncementSlot = (
  slot: AnnouncementSlot,
  data: {
    revision: number;
    enabled: boolean;
    maxItems: number;
    defaultFrequency: AnnouncementFrequency;
    note: string;
  }
) =>
  http.request<ApiResponse<AnnouncementSlotSetting>>(
    "put",
    `${root}/slots/${slot}`,
    { data }
  );
