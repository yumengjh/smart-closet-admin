import type { ManagedPlay, PlayEdit, PlayStatus } from "@/api/closet/plays";

export type PlayForm = {
  name: string;
  category: string;
  prompt: string;
  hint: string;
  restoreFace: boolean;
  selfPhoto: boolean;
  sort: number;
  status: PlayStatus;
  startsAtMs: number | null;
  endsAtMs: number | null;
};

export const CATEGORY_KEY = /^[a-z][a-z0-9-]{1,23}$/;
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

const length = (value: string) => [...value].length;
/** The service keeps names, prompts and hints on one line. */
export const oneLine = (value: string) => value.trim().replace(/\s+/g, " ");

export function categoryProblem(key: string | null, name: string) {
  if (key !== null && !CATEGORY_KEY.test(key))
    return "标识以小写字母开头，只用小写字母、数字和短横线，2–24 个字符";
  const size = length(oneLine(name));
  if (size < 1 || size > 8) return "分类名称 1–8 个字";
  return "";
}

export function playProblem(form: PlayForm) {
  const name = length(oneLine(form.name));
  if (name < 1 || name > 16) return "名称 1–16 个字";
  if (!form.category) return "请选择分类";
  const prompt = length(oneLine(form.prompt));
  if (prompt < 1 || prompt > 500) return "提示词 1–500 个字";
  if (length(oneLine(form.hint)) > 60) return "给用户的提示最多 60 个字";
  if (form.startsAtMs && form.endsAtMs && form.endsAtMs <= form.startsAtMs)
    return "结束时间要晚于开始时间";
  return "";
}

export function imageProblem(file: { type: string; size: number }) {
  if (!IMAGE_TYPES.includes(file.type)) return "请选择 PNG、JPEG 或 WebP 图片";
  if (!file.size || file.size > MAX_IMAGE_BYTES)
    return "图片不能为空，且不能超过 20 MB";
  return "";
}

export function playForm(row: ManagedPlay): PlayForm {
  return {
    name: row.name,
    category: row.category,
    prompt: row.prompt,
    hint: row.hint ?? "",
    restoreFace: row.restoreFace,
    selfPhoto: row.selfPhoto,
    sort: row.sort,
    status: row.status,
    startsAtMs: row.startsAtMs ?? null,
    endsAtMs: row.endsAtMs ?? null
  };
}

/** Only what changed; a cleared time is sent as 0. */
export function playChanges(row: ManagedPlay, form: PlayForm): PlayEdit {
  const before = playForm(row);
  const edit: PlayEdit = {};
  if (oneLine(form.name) !== before.name) edit.name = oneLine(form.name);
  if (form.category !== before.category) edit.category = form.category;
  if (oneLine(form.prompt) !== before.prompt)
    edit.prompt = oneLine(form.prompt);
  if (oneLine(form.hint) !== before.hint) edit.hint = oneLine(form.hint);
  if (form.restoreFace !== before.restoreFace)
    edit.restoreFace = form.restoreFace;
  if (form.selfPhoto !== before.selfPhoto) edit.selfPhoto = form.selfPhoto;
  if (form.sort !== before.sort) edit.sort = form.sort;
  if (form.status !== before.status) edit.status = form.status;
  if (form.startsAtMs !== before.startsAtMs)
    edit.startsAtMs = form.startsAtMs ?? 0;
  if (form.endsAtMs !== before.endsAtMs) edit.endsAtMs = form.endsAtMs ?? 0;
  return edit;
}

/** Why users cannot see a listed play right now; empty when they can. */
export function hiddenReason(
  row: Pick<
    ManagedPlay,
    "status" | "categoryEnabled" | "startsAtMs" | "endsAtMs"
  >,
  now = Date.now()
) {
  if (row.status !== "LISTED") return "";
  if (!row.categoryEnabled) return "分类已停用";
  if (row.startsAtMs && now < row.startsAtMs) return "还没到开始时间";
  if (row.endsAtMs && now >= row.endsAtMs) return "已过结束时间";
  return "";
}

export function duration(seconds: number) {
  const total = Math.round(seconds);
  if (total < 60) return `${total} 秒`;
  const rest = total % 60;
  return `${Math.floor(total / 60)} 分${rest ? ` ${rest} 秒` : ""}`;
}
