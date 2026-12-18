import { http } from "@/utils/http";
import type { ApiResponse } from "../user";

/** 鱼搭游客体验（鱼搭 docs/design/2026-12-17-游客体验：先逛再注册与展柜账号设计.md，管理接口 /api/manage/v1/guest）。 */
export type GuestVariant = "FEMALE" | "MALE" | "DEFAULT";
export const GUEST_VARIANTS: GuestVariant[] = ["FEMALE", "MALE", "DEFAULT"];
export const VARIANT_LABEL: Record<GuestVariant, string> = {
  FEMALE: "女生",
  MALE: "男生",
  DEFAULT: "不限"
};
export type GuestOccasion = "DAILY" | "COMMUTE" | "DATE" | "TRAVEL" | "SPORT";
export const OCCASIONS: GuestOccasion[] = [
  "DAILY",
  "COMMUTE",
  "DATE",
  "TRAVEL",
  "SPORT"
];
export const OCCASION_LABEL: Record<GuestOccasion, string> = {
  DAILY: "日常",
  COMMUTE: "上班",
  DATE: "约会",
  TRAVEL: "度假",
  SPORT: "运动"
};

export type GuestEntries = {
  try: boolean;
  renders: boolean;
  models: boolean;
  creations: boolean;
};
export type GuestLimits = {
  snapshotPerMinute: number;
  mediaPerMinute: number;
  tryPerMinute: number;
  tryPerDay: number;
  tryGlobalPerDay: number;
  eventsPerMinute: number;
  tryConcurrency: number;
};
export type GuestCaps = {
  garments: number;
  outfits: number;
  renders: number;
  models: number;
  creations: number;
};
/** 只读字段 enabled、deployDefault、clientIpSource 不能提交。 */
export type GuestSettingsInput = {
  enabledOverride: boolean | null;
  entries: GuestEntries;
  limits: GuestLimits;
  caps: GuestCaps;
  rawRetentionDays: number;
  autoPublish: boolean;
};
export type GuestSettings = GuestSettingsInput & {
  enabled: boolean;
  deployDefault: boolean;
  clientIpSource: string;
};

export type GuestCounts = GuestCaps;
export type GuestShowcase = {
  variant: GuestVariant;
  bound: boolean;
  username: string | null;
  displayName: string | null;
  boundAtMs: number | null;
  boundBy: string | null;
  rightsConfirmedAtMs: number | null;
  counts: GuestCounts;
  changedSincePublish: boolean | null;
};
export type GuestShowcases = {
  activeVersion: string | null;
  lastPublishedAtMs: number | null;
  items: GuestShowcase[];
};
export type GuestCheck = {
  level: "WARN" | "ERROR";
  code: string;
  variant?: GuestVariant | null;
  message: string;
};
export type GuestSnapshotGarment = {
  id: string;
  name: string;
  role: string;
  category: string;
  color: string;
  styles: string[];
  seasons: string[];
  thumbUrl: string;
  imageUrl: string;
};
export type GuestSnapshotImage = {
  id: string;
  name?: string | null;
  effect?: string | null;
  outfitId?: string | null;
  thumbUrl: string;
  imageUrl: string;
};
export type GuestSnapshotVariant = {
  garments: GuestSnapshotGarment[];
  outfits: { id: string; name: string; garmentIds: string[] }[];
  today: Record<
    GuestOccasion,
    { id: string; garmentIds: string[]; highlights: string[] }[]
  >;
  renders: GuestSnapshotImage[];
  models: GuestSnapshotImage[];
  creations: GuestSnapshotImage[];
};
/** 预览摘要（契约 1.18.0）：游客实际读到的快照第二版是正式接口响应的净化副本，后台只看摘要。 */
export type GuestPreviewSummary = {
  version: string;
  season: string;
  variants: Partial<Record<GuestVariant, GuestSnapshotVariant>>;
};
export type GuestPreview = {
  draftId: string;
  summary: GuestPreviewSummary;
  checks: GuestCheck[];
  stats: { images: number; bytes: number };
};
export type GuestPublishResult = {
  version: string;
  publishedAtMs: number;
  images: number;
  bytes: number;
  checks: GuestCheck[];
};
export type GuestSnapshotItem = {
  version: string;
  publishedAtMs: number;
  publishedBy: string | null;
  active: boolean;
  images: number;
  bytes: number;
};

export type GuestOverview = {
  from: string;
  to: string;
  visitors: number;
  pageViews: number;
  tries: number;
  triesCached: number;
  limited: number;
  authPrompts: number;
  registerClicks: number;
  registered: number;
  transferred: number;
  conversion: number | null;
};
export type GuestMetric =
  | "visitors"
  | "pageViews"
  | "tries"
  | "limited"
  | "registered"
  | "transferred";
export const METRIC_LABEL: Record<GuestMetric, string> = {
  visitors: "访客",
  pageViews: "浏览",
  tries: "试搭",
  limited: "被限流",
  registered: "注册成功",
  transferred: "已转移"
};
export type GuestDim =
  | "device"
  | "browser"
  | "os"
  | "referrer"
  | "landing"
  | "route";
export const DIM_LABEL: Record<GuestDim, string> = {
  device: "设备",
  browser: "浏览器",
  os: "系统",
  referrer: "来源网站",
  landing: "落地页",
  route: "页面"
};
export const DEVICE_LABEL: Record<string, string> = {
  MOBILE: "手机",
  TABLET: "平板",
  DESKTOP: "电脑",
  BOT: "机器人",
  UNKNOWN: "未知"
};
export type GuestVisitor = {
  visitorId: string;
  firstSeenAtMs: number;
  lastSeenAtMs: number;
  firstIp: string | null;
  lastIp: string | null;
  userAgent: string | null;
  device: string;
  browser: string | null;
  os: string | null;
  referrerHost: string | null;
  landing: string | null;
  events: number;
  transferredAtMs: number | null;
};
export type GuestVisitorEvent = {
  atMs: number;
  name: string;
  route: string | null;
  ip: string | null;
  props: Record<string, unknown> | null;
};
export type GuestIp = {
  ip: string;
  requests: number;
  limited: number;
  tries: number;
  visitors: number;
  lastSeenAtMs: number;
  blocked: boolean;
};
export type GuestBlock = {
  id: string;
  cidr: string;
  reason: string;
  expiresAtMs: number | null;
  createdAtMs: number;
  createdBy: string | null;
};
/** 上游分页，页码从 1 开始。 */
export type GuestPaged<T> = {
  items: T[];
  total: number;
  page: number;
  size: number;
};

const root = "/closet/guest";
const variantPath = (variant: GuestVariant) =>
  `${root}/showcases/${encodeURIComponent(variant)}/account`;

export const getGuestSettings = () =>
  http.request<ApiResponse<GuestSettings>>("get", `${root}/settings`);
export const putGuestSettings = (data: GuestSettingsInput) =>
  http.request<ApiResponse<GuestSettings>>("put", `${root}/settings`, { data });

export const getGuestShowcases = () =>
  http.request<ApiResponse<GuestShowcases>>("get", `${root}/showcases`);
export const bindGuestShowcase = (
  variant: GuestVariant,
  data: { username: string; password: string; rightsConfirmed: boolean }
) =>
  http.request<ApiResponse<GuestShowcase>>("put", variantPath(variant), {
    data
  });
export const unbindGuestShowcase = (variant: GuestVariant) =>
  http.request<void>("delete", variantPath(variant));

/** 第一次生成要把展柜图片全部转一遍，可能要几分钟；之后有缓存会快很多。等待上限与管理后端 APP_CLOSET_SLOW_READ_TIMEOUT（默认 5 分钟）一致。 */
export const previewGuest = () =>
  http.request<ApiResponse<GuestPreview>>("post", `${root}/preview`, {
    timeout: 300000
  });
export const getGuestPreviewMedia = (draftId: string, file: string) =>
  http.request<Blob>(
    "get",
    `${root}/preview/${encodeURIComponent(draftId)}/media/${encodeURIComponent(file)}`,
    { responseType: "blob" }
  );
export const publishGuest = () =>
  http.request<ApiResponse<GuestPublishResult>>("post", `${root}/publish`, {
    timeout: 300000
  });
export const getGuestSnapshots = () =>
  http.request<ApiResponse<{ items: GuestSnapshotItem[] }>>(
    "get",
    `${root}/snapshots`
  );
export const activateGuestSnapshot = (version: string) =>
  http.request<ApiResponse<GuestSnapshotItem>>(
    "post",
    `${root}/snapshots/${encodeURIComponent(version)}/activate`
  );

export const getGuestOverview = (params: { from?: string; to?: string }) =>
  http.request<ApiResponse<GuestOverview>>("get", `${root}/stats/overview`, {
    params
  });
export const getGuestTrend = (params: { metric: GuestMetric; days: number }) =>
  http.request<
    ApiResponse<{
      metric: GuestMetric;
      points: { date: string; value: number }[];
    }>
  >("get", `${root}/stats/trend`, { params });
export const getGuestBreakdown = (params: {
  dim: GuestDim;
  from?: string;
  to?: string;
}) =>
  http.request<
    ApiResponse<{ dim: GuestDim; items: { key: string; count: number }[] }>
  >("get", `${root}/stats/breakdown`, { params });

export const getGuestVisitors = (params: {
  page: number;
  size: number;
  ip?: string;
}) =>
  http.request<ApiResponse<GuestPaged<GuestVisitor>>>(
    "get",
    `${root}/visitors`,
    { params }
  );
export const getGuestVisitorEvents = (visitorId: string) =>
  http.request<ApiResponse<{ items: GuestVisitorEvent[] }>>(
    "get",
    `${root}/visitors/${encodeURIComponent(visitorId)}/events`
  );
export const getGuestIps = (params: {
  days: number;
  sort: "requests" | "limited";
  page: number;
  size: number;
}) =>
  http.request<ApiResponse<GuestPaged<GuestIp>>>("get", `${root}/ips`, {
    params
  });
export const getGuestBlocks = () =>
  http.request<ApiResponse<{ items: GuestBlock[] }>>("get", `${root}/blocks`);
export const addGuestBlock = (data: {
  cidr: string;
  reason: string;
  expiresAtMs: number | null;
}) => http.request<ApiResponse<GuestBlock>>("post", `${root}/blocks`, { data });
export const deleteGuestBlock = (id: string) =>
  http.request<void>("delete", `${root}/blocks/${encodeURIComponent(id)}`);
