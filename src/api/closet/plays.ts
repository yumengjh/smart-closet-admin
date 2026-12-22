import { http } from "@/utils/http";
import type { ApiResponse } from "../user";

export type PlayStatus = "DRAFT" | "LISTED" | "UNLISTED";
export type PlayAction = "LIST" | "UNLIST" | "REMOVE";

export type PlayCategory = {
  key: string;
  name: string;
  sort: number;
  enabled: boolean;
  playCount: number;
  listedCount: number;
  createdAtMs: number;
  updatedAtMs: number;
};
export type PlayCategoryCreate = { key: string; name: string; sort?: number };
export type PlayCategoryEdit = {
  name?: string;
  sort?: number;
  enabled?: boolean;
};

export type ManagedPlay = {
  id: string;
  name: string;
  category: string;
  categoryName: string;
  categoryEnabled: boolean;
  prompt: string;
  hint: string | null;
  restoreFace: boolean;
  selfPhoto: boolean;
  status: PlayStatus;
  sort: number;
  startsAtMs: number | null;
  endsAtMs: number | null;
  hasCover: boolean;
  coverVersion: number;
  version: number;
  tryCount: number;
  createdAtMs: number;
  updatedAtMs: number;
};
export type PlayCreate = {
  name: string;
  category: string;
  prompt: string;
  hint?: string;
  restoreFace?: boolean;
  selfPhoto?: boolean;
};
export type PlayEdit = Partial<PlayCreate> & {
  status?: PlayStatus;
  sort?: number;
  /** 0 clears the time. */
  startsAtMs?: number;
  endsAtMs?: number;
};
export type PlayFilters = {
  /** 0-based; the admin server adds 1 before calling the closet service. */
  page: number;
  size: number;
  status?: PlayStatus;
  category?: string;
  q?: string;
};
export type PlayStat = {
  playId: string;
  name: string;
  sessions: number;
  seconds: number;
  credits: number;
};

const root = "/closet/plays";
const categories = `${root}/categories`;
const category = (key: string) => `${categories}/${encodeURIComponent(key)}`;
const item = (id: string) => `${root}/${encodeURIComponent(id)}`;

export const getPlayCategories = () =>
  http.request<ApiResponse<{ items: PlayCategory[] }>>("get", categories);
export const createPlayCategory = (data: PlayCategoryCreate) =>
  http.request<ApiResponse<PlayCategory>>("post", categories, { data });
export const editPlayCategory = (key: string, data: PlayCategoryEdit) =>
  http.request<ApiResponse<PlayCategory>>("patch", category(key), { data });
export const removePlayCategory = (key: string) =>
  http.request<void>("delete", category(key));

export const getPlays = (params: PlayFilters) =>
  http.request<ApiResponse<{ items: ManagedPlay[]; total: number }>>(
    "get",
    root,
    { params }
  );
export const createPlay = (data: PlayCreate) =>
  http.request<ApiResponse<ManagedPlay>>("post", root, { data });
export const editPlay = (id: string, data: PlayEdit) =>
  http.request<ApiResponse<ManagedPlay>>("patch", item(id), { data });
export const removePlay = (id: string) =>
  http.request<void>("delete", item(id));
export const batchPlays = (ids: string[], action: PlayAction) =>
  http.request<ApiResponse<{ updated: number }>>("post", `${root}/batch`, {
    data: { ids, action }
  });
export const getPlayCover = (id: string) =>
  http.request<Blob>("get", `${item(id)}/cover`, { responseType: "blob" });
export const putPlayCover = (id: string, file: File) =>
  http.request<ApiResponse<ManagedPlay>>("put", `${item(id)}/cover`, {
    data: file,
    headers: { "Content-Type": file.type },
    timeout: 60000
  });
export const removePlayCover = (id: string) =>
  http.request<ApiResponse<ManagedPlay>>("delete", `${item(id)}/cover`);
export const getPlayStats = (days: number) =>
  http.request<ApiResponse<{ days: number; items: PlayStat[] }>>(
    "get",
    `${root}/stats`,
    { params: { days } }
  );
