import { http } from "@/utils/http";
import { stringify } from "qs";
import type { ApiResponse } from "../user";
import type { CountItem, TrendMetric } from "./insights";

export type Page<T> = {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};
export type TaskStatus =
  | "QUEUED"
  | "RUNNING"
  | "WAITING_QUOTA"
  | "FAILED"
  | "SUCCEEDED"
  | "CANCELLED";
export type Task = {
  id: string;
  kind: string;
  ownerUsername: string | null;
  status: TaskStatus;
  stage: number;
  pool: string;
  priority: number;
  waitReason: string | null;
  errorMessage: string | null;
  attempts: number;
  createdAtMs: number;
  updatedAtMs: number;
  nextRunAtMs: number;
};
export type OperationLog = {
  id: string;
  occurredAtMs: number;
  keyId: string;
  operator: string | null;
  requestId: string | null;
  action: string;
  targetUsername: string | null;
  result: string;
  detail: string | null;
};
export type OpsStatus = {
  status: string;
  issues: Array<{ code: string; message: string }>;
  app: {
    version: string;
    buildVersion?: string;
    commit?: string;
    startedAtMs: number;
    uptimeMs: number;
    java: string;
  };
  jvm: {
    heapUsedBytes: number;
    heapMaxBytes: number;
    nonHeapUsedBytes: number;
    threads: number;
    processors: number;
    systemLoadAverage: number;
    processCpuLoad: number | null;
    processRssBytes: number | null;
    systemMemoryTotalBytes?: number;
    systemMemoryFreeBytes?: number;
  };
  storage: {
    totalBytes?: number;
    usableBytes?: number;
    usedRatio?: number;
    databaseBytes: number | null;
    error?: string;
  };
  models: Record<string, Record<string, unknown>>;
  indexes: Record<
    string,
    { coverage: number; total: number; indexed?: number; measured?: number }
  >;
  queue: {
    byStatus: Record<string, number>;
    byKind: Array<{
      kind: string;
      queued: number;
      running: number;
      waitingQuota: number;
      failed24h: number;
    }>;
    oldestQueuedAgeMs: number | null;
    failed24h: number;
  };
  providers: Record<string, unknown> & {
    pools?: Array<{
      pool: string;
      available: number;
      total: number;
      degraded: boolean;
    }>;
    alertsFiring?: number;
  };
  sessions: { active: number; onlineLast5Min: number };
  database?: { vendor: "H2" | "POSTGRESQL"; schemaVersion: string | null };
  generatedAtMs: number;
};
export type MailUsage = {
  enabled: boolean;
  available: boolean;
  dailyLimit: number;
  ordinaryLimit: number;
  usedToday: number;
  logRetentionDays: number;
  days: number;
  byDay: Array<{
    date: string;
    purpose: string;
    status: string;
    count: number;
  }>;
  errors: Array<{ errorKind: string; count: number }>;
};
export type FileDeletions = {
  pending: number;
  /** 已失败至少 5 次、仍在重试。 */
  failing: number;
  oldestCreatedAtMs: number | null;
};
export type MonitorRule = {
  rule: string;
  firing: boolean;
  sinceMs: number | null;
  lastCheckedMs: number | null;
  reading: string | null;
  threshold: string | null;
};
export type MonitorStatus = {
  enabled: boolean;
  alertConfigured: boolean;
  intervalSeconds: number;
  rules: MonitorRule[];
};
export type Series = Array<{ metric: TrendMetric; values: number[] }>;
export type DashboardSnapshot = {
  generatedAtMs: number;
  refreshAfterMs: number;
  tiles: Record<
    string,
    | number
    | null
    | Array<{
        currency: string | null;
        paidMinor?: number;
        costMicro?: number;
        unknownCostUses?: number;
      }>
  >;
  hourly: { hours: string[]; series: Series };
  daily: { days: string[]; series: Series };
  distributions: {
    categories: CountItem[];
    colors: CountItem[];
    seasons: CountItem[];
    recommendationSources7d: Array<{
      source: string;
      shown: number;
      adopted: number;
    }>;
    styles?: CountItem[];
    genderFits?: CountItem[];
    closetSizes?: CountItem[];
    registeredVia?: CountItem[];
    aiFeatures30d?: Array<{ key: string; calls: number; tokens: number }>;
  };
  growth?: { days: string[]; newUsers: number[]; cumulative: number[] };
  heatmap?: { days: number; cells: Array<[number, number, number]> };
  feed?: Array<{
    atMs: number;
    kind:
      | "GARMENT_ADDED"
      | "OUTFIT_SAVED"
      | "WEAR_LOGGED"
      | "RECOMMENDATION_LIKED"
      | "USER_REGISTERED";
    label: string | null;
  }>;
  ops: {
    status: string;
    issues: number;
    queueBacklog: number;
    failed24h: number;
  };
};
export type DailyExport = {
  from: string;
  to: string;
  columns: string[];
  rows: Array<Record<string, unknown>>;
};
export type EventType =
  | "garment_created"
  | "model_usage"
  | "outfit_created"
  | "quick_intake"
  | "recommendation_feedback"
  | "recommendation_shown"
  | "user_created"
  | "wear_logged"
  | "billing_order"
  | "billing_ledger";
export type EventPage = {
  items: Array<{
    type: EventType;
    id: string;
    atMs: number;
    userKey: string;
    attrs: Record<string, unknown>;
  }>;
  nextCursor: string;
  hasMore: boolean;
  watermarkMs: number;
};
export type TemplateReview = {
  reviewStatus?: "PENDING_REVIEW" | "APPROVED" | "REJECTED";
  enabled?: boolean;
  bonus?: number;
};
export type OutfitTemplate = Required<TemplateReview> & {
  id: string;
  text: string;
  source: "FILE" | "SAMPLE";
  active: boolean;
  defaultBonus: number;
  reviewedBy: string | null;
  reviewedAtMs: number;
  kind: string;
  audience: string[];
  seasons: string[];
  occasions: string[];
  validFrom: string | null;
  validUntil: string | null;
  reference: string;
  slots: unknown[];
};
export type TemplateList = {
  version: string;
  maxBonus: number;
  active: number;
  items: OutfitTemplate[];
};
export type PendingStyleTerm = {
  term: string;
  styles: string[];
  hits: number;
  proposers: number;
  legacy: boolean;
  firstProposedAtMs: number;
  lastProposedAtMs: number;
  sharedStyles: string[] | null;
};
export type PendingStyleTermPage = Page<PendingStyleTerm> & {
  vocabulary: string[];
};
export type StyleTermTarget = { term: string; proposedStyles: string[] };
export type StyleTermApproval = StyleTermTarget & { styles?: string[] };
export type StyleTermBatchResult = {
  succeeded: number;
  failed: number;
  results: Array<StyleTermTarget & { ok: boolean; code?: string }>;
};
export type SiteTokenBudget = {
  site: { limit: number; used: number };
  userDefault: { limit: number };
  resetAtMs: number;
};
export type SecurityAuditCategory =
  | "AUTH"
  | "ACCESS"
  | "ACCOUNT"
  | "INVITE"
  | "ASSISTANT"
  | "MANAGEMENT"
  | "MODEL";
export type SecurityAuditItem = {
  id: string;
  occurredAtMs: number;
  category: SecurityAuditCategory;
  source:
    | "ACCOUNT_EVENT"
    | "MANAGEMENT_LOG"
    | "MODEL_USAGE"
    | "GENERATION_ATTEMPT";
  type: string;
  subject: string;
  actor: string;
  result?: string | null;
  detail?: string | null;
};
export type SecurityAuditIntegrity = {
  status: "INTACT" | "TAMPERED" | "EMPTY";
  sealedDays: number;
  verifiedDays: number;
  expiredDays: number;
  unsealedDays: number;
  latestDay?: string | null;
  latestDigest?: string | null;
  problems: Array<{
    day: string;
    kind: "ROWS_MODIFIED" | "CHAIN_BROKEN" | "DIGEST_ALTERED";
    message: string;
  }>;
};
const root = "/closet";
const repeatParams = {
  serialize: (query: Record<string, unknown>) =>
    stringify(query, { arrayFormat: "repeat" })
};
export const getClosetOps = () =>
  http.request<ApiResponse<OpsStatus>>("get", `${root}/ops/status`);
export const getClosetMailUsage = (days = 7) =>
  http.request<ApiResponse<MailUsage>>("get", `${root}/ops/mail`, {
    params: { days }
  });
/** 等待删除的图片（回收站与注销账号，1.21）；只有数量。 */
export const getClosetFileDeletions = () =>
  http.request<ApiResponse<FileDeletions>>("get", `${root}/ops/file-deletions`);
export const getClosetMonitor = () =>
  http.request<ApiResponse<MonitorStatus>>("get", `${root}/ops/monitor`);
export const getClosetAssistantTokenBudget = () =>
  http.request<ApiResponse<SiteTokenBudget>>(
    "get",
    `${root}/ops/assistant-token-budget`
  );
export const listClosetSecurityAudit = (params: {
  from?: string;
  to?: string;
  username?: string;
  category?: SecurityAuditCategory;
  type?: string;
  page: number;
  size: number;
}) =>
  http.request<ApiResponse<Page<SecurityAuditItem>>>(
    "get",
    `${root}/security-audit`,
    { params }
  );
export const checkClosetSecurityAuditIntegrity = () =>
  http.request<ApiResponse<SecurityAuditIntegrity>>(
    "get",
    `${root}/security-audit/integrity`
  );
export const getClosetTasks = (params: {
  status?: TaskStatus[];
  kind?: string;
  page: number;
  size: number;
}) =>
  http.request<ApiResponse<Page<Task>>>("get", `${root}/ops/tasks`, {
    params,
    paramsSerializer: repeatParams
  });
export const getClosetOperationLog = (params: {
  from?: string;
  to?: string;
  action?: string;
  targetUsername?: string;
  page: number;
  size: number;
}) =>
  http.request<ApiResponse<Page<OperationLog>>>(
    "get",
    `${root}/ops/operation-log`,
    { params }
  );
export const getClosetDashboard = () =>
  http.request<ApiResponse<DashboardSnapshot>>(
    "get",
    `${root}/dashboard/snapshot`
  );
export const getClosetDailyExport = (params: { from?: string; to?: string }) =>
  http.request<ApiResponse<DailyExport>>("get", `${root}/exports/daily`, {
    params: { ...params, format: "json" }
  });
export const downloadClosetDailyCsv = (params: {
  from?: string;
  to?: string;
}) =>
  http.request<Blob>("get", `${root}/exports/daily`, {
    params: { ...params, format: "csv" },
    responseType: "blob"
  });
export const getClosetEvents = (params: {
  cursor?: string;
  since?: number;
  limit?: number;
  types?: EventType[];
}) =>
  http.request<ApiResponse<EventPage>>("get", `${root}/exports/events`, {
    params,
    paramsSerializer: repeatParams
  });
export const getClosetTemplates = () =>
  http.request<ApiResponse<TemplateList>>("get", `${root}/templates`);
export const reviewClosetTemplate = (id: string, data: TemplateReview) =>
  http.request<ApiResponse<OutfitTemplate>>(
    "patch",
    `${root}/templates/${encodeURIComponent(id)}`,
    { data }
  );
export const getClosetPendingStyleTerms = (params: {
  page: number;
  size: number;
}) =>
  http.request<ApiResponse<PendingStyleTermPage>>(
    "get",
    `${root}/style-terms/pending`,
    { params }
  );
export const approveClosetStyleTerm = (data: StyleTermApproval) =>
  http.request<ApiResponse<{ term: string; approved: boolean }>>(
    "post",
    `${root}/style-terms/pending/approve`,
    { data }
  );
export const rejectClosetStyleTerm = (data: StyleTermTarget) =>
  http.request<ApiResponse<{ term: string; approved: boolean }>>(
    "post",
    `${root}/style-terms/pending/reject`,
    { data }
  );
export const batchReviewClosetStyleTerms = (data: {
  action: "APPROVE" | "REJECT";
  items: StyleTermTarget[];
}) =>
  http.request<ApiResponse<StyleTermBatchResult>>(
    "post",
    `${root}/style-terms/pending/batch`,
    { data }
  );
