/** 鱼搭游客体验管理页共用：取接口返回的中文说明。 */
type Failure = {
  response?: {
    status?: number;
    data?: {
      message?: string;
      violations?: { field: string; message: string }[];
    };
  };
};

export const failureMessage = (error: unknown, fallback: string) =>
  (error as Failure)?.response?.data?.message || fallback;

export const failureStatus = (error: unknown) =>
  (error as Failure)?.response?.status;

/** 发布被检查拒绝时，上游把每条检查转成 violations。 */
export const failureLines = (error: unknown) =>
  ((error as Failure)?.response?.data?.violations ?? []).map(
    item => item.message
  );

export const EVENT_LABEL: Record<string, string> = {
  visit: "第一次打开",
  page: "浏览页面",
  variant_switch: "切换女生 / 男生",
  swipe: "左右滑卡片",
  try_open: "打开试搭",
  auth_prompt: "弹出注册面板",
  register_click: "点了注册",
  login_click: "点了登录",
  registered: "注册成功",
  local_clear: "清除本机记录",
  try: "试搭一次",
  limited: "被限流",
  transfer_done: "转到账号"
};
