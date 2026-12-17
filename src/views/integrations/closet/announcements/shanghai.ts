// 公告的时间一律按 Asia/Shanghai（UTC+8，无夏令时）显示与选择，不依赖浏览器时区。
const OFFSET = 8 * 60 * 60 * 1000;
const pad = (value: number) => String(value).padStart(2, "0");

/** 毫秒 → 本地字段等于上海墙钟时间的 Date，给日期选择器显示用。 */
export const toPickerDate = (ms: number) => {
  const shifted = new Date(ms + OFFSET);
  return new Date(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate(),
    shifted.getUTCHours(),
    shifted.getUTCMinutes(),
    shifted.getUTCSeconds()
  );
};
/** 日期选择器选出的 Date（把本地字段当作上海墙钟）→ 毫秒。 */
export const fromPickerDate = (date: Date) =>
  Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds()
  ) - OFFSET;
/** 上海时间 `YYYY-MM-DD HH:mm`。 */
export const formatShanghai = (ms?: number | null) => {
  if (!ms) return "—";
  const d = new Date(ms + OFFSET);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
};
