import { http } from "@/utils/http";
import type { ApiResponse } from "../user";

export type EtaKind =
  | "RENDER_OOTD"
  | "RENDER_BASELINE"
  | "CREATION"
  | "REALTIME_START";
export type EtaTier = "STANDARD" | "PREMIUM";
export type EtaMode = "COMPUTED" | "MANUAL";
export type EtaSetting = {
  kind: EtaKind;
  tier: EtaTier;
  mode: EtaMode;
  effectiveSeconds: number;
  defaultSeconds: number;
  manualSeconds: number | null;
  computedSeconds: number | null;
  computedP80Seconds: number | null;
  sampleCount: number | null;
  computedAtMs: number | null;
  recentSamples: number;
  recentFailures: number;
};
export type EtaRecomputeResult = {
  kind: EtaKind;
  tier: EtaTier;
  samples: number;
  seconds: number | null;
  p80Seconds: number | null;
  insufficient: boolean;
};
const root = "/closet/eta";
export const listEta = () =>
  http.request<ApiResponse<{ items: EtaSetting[] }>>("get", root);
export const updateEta = (
  kind: EtaKind,
  tier: EtaTier,
  data: { mode: EtaMode; manualSeconds?: number }
) =>
  http.request<ApiResponse<EtaSetting>>("put", `${root}/${kind}/${tier}`, {
    data
  });
export const recomputeEta = (data?: { kind?: EtaKind; tier?: EtaTier }) =>
  http.request<ApiResponse<{ items: EtaRecomputeResult[] }>>(
    "post",
    `${root}/recompute`,
    data ? { data } : undefined
  );
