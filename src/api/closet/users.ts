import { http } from "@/utils/http";
import type { ApiResponse } from "../user";

export type ClosetRole = "USER" | "ADMIN";
export type ClosetUserStatus = "ENABLED" | "DISABLED";
export type RegisteredVia = "ADMIN" | "INVITE" | "OPEN";
export type LoginLock = {
  locked: boolean;
  recentFailures: number;
  retryAfterSeconds: number;
};
export type AccountEvent = {
  occurredAtMs: number;
  actor: string;
  action: string;
  detail: string | null;
};
export type AccountAuditEvent = AccountEvent & { id: string; username: string };
export type ClosetUserSummary = {
  displayName: string | null;
  registeredVia: RegisteredVia;
  lastLoginAtMs: number | null;
  deactivatedAtMs: number | null;
  /** 注销中的账号将在这个时间永久删除（1.21）；已注销但保留数据的老账号为 null。 */
  purgeAtMs?: number | null;
  /** 由管理员注销，本人不能登录取消（1.21）。 */
  closedByAdmin?: boolean;
  /** 内置头像的 key（1.21）。 */
  avatar?: string | null;
  username: string;
  /** 用户编号：与鱼搭管理接口、Umami 的 Distinct ID 相同（HMAC 前 16 位），用于从统计数据定位账号。 */
  userKey?: string;
  role: ClosetRole;
  enabled: boolean;
  mustChangePassword: boolean;
  createdAtMs: number;
  lastActiveAtMs: number | null;
  activeSessionCount: number;
  garmentCount: number;
  outfitCount: number;
  /** 是否绑定了验证过的邮箱（1.10）；接口不返回邮箱全文。 */
  emailBound?: boolean;
  /** 打码邮箱，未绑定为 null。 */
  emailMasked?: string | null;
};
export type ClosetUserDetail = ClosetUserSummary & {
  inviteId: string | null;
  loginLock: LoginLock;
  garments: Record<string, number>;
  outfitPlanCount: number;
  quickIntakeCount: number;
  hasWearerProfile: boolean;
  activePortableLinkCount: number;
  quota: ClosetQuota;
};
export type ClosetPage<T> = {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};
export type ClosetUserQuery = {
  q?: string;
  /** 精确匹配用户编号（16 位小写十六进制）。 */
  userKey?: string;
  status?: ClosetUserStatus;
  role?: ClosetRole;
  registeredVia?: RegisteredVia;
  deactivated?: boolean;
  sort?: "createdAt" | "username" | "lastActiveAt" | "lastLoginAt";
  order?: "asc" | "desc";
  page: number;
  size: number;
};
export type ClosetSession = {
  sessionRef: string;
  createdAtMs: number;
  lastAccessAtMs: number;
  expiresAtMs: number;
  portable: boolean;
};
export type PortableLink = {
  id: string;
  createdAtMs: number;
  expiresAtMs: number;
  sessionExpiresAtMs: number | null;
  status: string;
};
export type ClosetQuotaItem = {
  limit: number;
  used: number;
  overridden: boolean;
};
export type ClosetQuota = {
  image: ClosetQuotaItem;
  agent: ClosetQuotaItem;
  resetAtMs: number;
};
export type ClosetTokenBudget = {
  limit: number;
  used: number;
  overridden: boolean;
  defaultLimit: number;
  resetAtMs: number;
};
export type CredentialResult = {
  username: string;
  temporaryPassword: string | null;
};

const root = "/closet/users";
export const listClosetUsers = (params: ClosetUserQuery) =>
  http.request<ApiResponse<ClosetPage<ClosetUserSummary>>>("get", root, {
    params
  });
export const getClosetUser = (username: string) =>
  http.request<ApiResponse<ClosetUserDetail>>(
    "get",
    `${root}/${encodeURIComponent(username)}`
  );
export const createClosetUser = (data: {
  username: string;
  displayName?: string;
  role: ClosetRole;
  password: string | null;
}) => http.request<ApiResponse<CredentialResult>>("post", root, { data });
export const updateClosetUserStatus = (username: string, enabled: boolean) =>
  http.request<
    ApiResponse<{ username: string; enabled: boolean; revokedSessions: number }>
  >("patch", `${root}/${encodeURIComponent(username)}/status`, {
    data: { enabled }
  });
/** 代为注销：立即停用，等待期满后永久删除；本人不能登录取消。 */
export const closeClosetUser = (username: string) =>
  http.request<
    ApiResponse<{
      username: string;
      purgeAtMs: number;
      revokedSessions: number;
    }>
  >("post", `${root}/${encodeURIComponent(username)}/closing`, {
    data: { confirm: username }
  });
/** 立即永久删除已注销的账号。WAITING：还有任务在跑，之后每小时重试。 */
export const purgeClosetUser = (username: string) =>
  http.request<ApiResponse<{ state: "PURGED" | "WAITING" }>>(
    "delete",
    `${root}/${encodeURIComponent(username)}`,
    { data: { confirm: username } }
  );
export const updateClosetUserRole = (username: string, role: ClosetRole) =>
  http.request<
    ApiResponse<{ username: string; role: ClosetRole; revokedSessions: number }>
  >("patch", `${root}/${encodeURIComponent(username)}/role`, {
    data: { role }
  });
export const resetClosetUserPassword = (
  username: string,
  password: string | null = null
) =>
  http.request<ApiResponse<CredentialResult & { revokedSessions: number }>>(
    "post",
    `${root}/${encodeURIComponent(username)}/password-reset`,
    { data: { password } }
  );
export const listClosetUserSessions = (username: string) =>
  http.request<ApiResponse<ClosetSession[]>>(
    "get",
    `${root}/${encodeURIComponent(username)}/sessions`
  );
export const revokeClosetUserSessions = (username: string) =>
  http.request<ApiResponse<{ revokedSessions: number }>>(
    "delete",
    `${root}/${encodeURIComponent(username)}/sessions`
  );
export const listPortableLinks = (username: string) =>
  http.request<ApiResponse<PortableLink[]>>(
    "get",
    `${root}/${encodeURIComponent(username)}/portable-links`
  );
export const revokePortableLink = (username: string, id: string) =>
  http.request<void>(
    "delete",
    `${root}/${encodeURIComponent(username)}/portable-links/${encodeURIComponent(id)}`
  );
export const getClosetUserQuota = (username: string) =>
  http.request<ApiResponse<ClosetQuota>>(
    "get",
    `${root}/${encodeURIComponent(username)}/quota`
  );
export const updateClosetUserQuota = (
  username: string,
  data: { imageDailyLimit: number | null; agentDailyLimit: number | null }
) =>
  http.request<ApiResponse<ClosetQuota>>(
    "put",
    `${root}/${encodeURIComponent(username)}/quota`,
    { data }
  );
export const getClosetUserTokenBudget = (username: string) =>
  http.request<ApiResponse<ClosetTokenBudget>>(
    "get",
    `${root}/${encodeURIComponent(username)}/token-budget`
  );
export const updateClosetUserTokenBudget = (
  username: string,
  dailyTokenLimit: number | null
) =>
  http.request<ApiResponse<ClosetTokenBudget>>(
    "put",
    `${root}/${encodeURIComponent(username)}/token-budget`,
    { data: { dailyTokenLimit } }
  );

export const updateClosetUserProfile = (
  username: string,
  displayName: string
) =>
  http.request<ApiResponse<{ username: string; displayName: string | null }>>(
    "patch",
    `${root}/${encodeURIComponent(username)}/profile`,
    { data: { displayName } }
  );
export const revokeClosetUserSession = (username: string, sessionRef: string) =>
  http.request<void>(
    "delete",
    `${root}/${encodeURIComponent(username)}/sessions/${encodeURIComponent(sessionRef)}`
  );
export const getClosetUserLoginLock = (username: string) =>
  http.request<ApiResponse<LoginLock>>(
    "get",
    `${root}/${encodeURIComponent(username)}/login-lock`
  );
export const clearClosetUserLoginLock = (username: string) =>
  http.request<ApiResponse<LoginLock>>(
    "delete",
    `${root}/${encodeURIComponent(username)}/login-lock`
  );
export const getClosetUserEvents = (username: string) =>
  http.request<ApiResponse<AccountEvent[]>>(
    "get",
    `${root}/${encodeURIComponent(username)}/events`
  );
export const listClosetAccountEvents = (params: {
  from?: string;
  to?: string;
  username?: string;
  action?: string;
  actor?: string;
  page: number;
  size: number;
}) =>
  http.request<ApiResponse<ClosetPage<AccountAuditEvent>>>(
    "get",
    "/closet/account-events",
    { params }
  );
