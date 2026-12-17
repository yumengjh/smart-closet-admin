import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const api = await read("src/api/closet/guest.ts");

function assertApi(name, method, suffix) {
  const start = api.indexOf(`export const ${name} =`);
  assert.notEqual(start, -1, `missing API function ${name}`);
  const end = api.indexOf("\nexport const ", start + 1);
  const body = api.slice(start, end < 0 ? api.length : end);
  assert.ok(body.includes(`"${method}"`), `${name} must use ${method.toUpperCase()}`);
  assert.ok(body.includes(suffix), `${name} must target ${suffix}`);
}

assert.ok(api.includes('const root = "/closet/guest"'));
for (const [name, method, suffix] of [
  ["getGuestSettings", "get", "/settings"],
  ["putGuestSettings", "put", "/settings"],
  ["getGuestShowcases", "get", "/showcases"],
  ["bindGuestShowcase", "put", "variantPath(variant)"],
  ["unbindGuestShowcase", "delete", "variantPath(variant)"],
  ["previewGuest", "post", "/preview"],
  ["getGuestPreviewMedia", "get", "/preview/${encodeURIComponent(draftId)}/media/${encodeURIComponent(file)}"],
  ["publishGuest", "post", "/publish"],
  ["getGuestSnapshots", "get", "/snapshots"],
  ["activateGuestSnapshot", "post", "/snapshots/${encodeURIComponent(version)}/activate"],
  ["getGuestOverview", "get", "/stats/overview"],
  ["getGuestTrend", "get", "/stats/trend"],
  ["getGuestBreakdown", "get", "/stats/breakdown"],
  ["getGuestVisitors", "get", "/visitors"],
  ["getGuestVisitorEvents", "get", "/visitors/${encodeURIComponent(visitorId)}/events"],
  ["getGuestIps", "get", "/ips"],
  ["getGuestBlocks", "get", "/blocks"],
  ["addGuestBlock", "post", "/blocks"],
  ["deleteGuestBlock", "delete", "/blocks/${encodeURIComponent(id)}"]
]) assertApi(name, method, suffix);
assert.ok(api.includes("/showcases/${encodeURIComponent(variant)}/account"));
// 预览图要带登录态，按 blob 取。
assert.match(api, /responseType: "blob"/);

// 菜单、路由、权限、图标登记。
for (const [path, text] of [
  ["src/api/navigation.ts", '"closet-guest"'],
  ["src/api/routes.ts", '"closet-guest"'],
  ["src/router/utils.ts", '"closet-guest"'],
  ["src/views/system/menu/index.vue", 'value="closet-guest"'],
  ["src/components/ReIcon/src/offlineIcon.ts", '["ri/user-search-line"'],
  ["src/views/system/admin-code-presentation.mjs", '"closet:guest:publish"'],
  ["src/views/system/admin-code-presentation.mjs", "CLOSET_GUEST_BLOCK_ADD"]
]) assert.ok((await read(path)).includes(text), `${path} must register ${text}`);

// 页面：布局沿用现有页面，四个标签，用途说明照文案。
const index = await read("src/views/integrations/closet/guest/index.vue");
assert.match(index, /class="page-root space-y-4"/);
assert.match(index, /<h2 class="text-base font-semibold">游客体验<\/h2>/);
assert.ok(index.includes("没登录的人打开鱼搭时看到的内容和规则。游客看到的衣物、搭配、上身图、形象图、作品都来自展柜账号：在鱼搭里正常登录展柜账号制作内容，在这里预览并发布。"));
for (const label of ["开关与限流", "展柜", "数据", "访问记录与封禁"]) assert.ok(index.includes(`label="${label}"`), label);

const notes = {
  GuestSettings: "游客体验的总开关、对游客开放哪些入口，以及游客接口的限流。关闭后，没登录的人和以前一样只能看到登录页。",
  GuestShowcases: "每个分套绑定一个展柜账号。发布时把账号里能公开的内容整个打包成快照，个人资料、聊天、穿搭收藏不会带出去；不想展示的内容，直接在展柜账号里删除。账号里的改动要重新发布才会生效。",
  GuestStats: "游客的访问与转化，按天汇总。",
  GuestVisits: "的游客访问明细，含 IP 与浏览器信息，只用于安全防护与统计，过期自动删除。频繁请求的 IP 可以在这里封禁。"
};
for (const [file, note] of Object.entries(notes)) {
  const source = await read(`src/views/integrations/closet/guest/${file}.vue`);
  assert.ok(source.includes(note), `${file} must start with its purpose note`);
  assert.ok(source.includes('type="info"'), `${file} shows the note as an info alert`);
}
const showcases = await read("src/views/integrations/closet/guest/GuestShowcases.vue");
assert.ok(showcases.includes("这个账号里带人物的图都有使用权且不含未成年人"));
assert.ok(showcases.includes("切回这个版本"));
assert.match(showcases, /:disabled="!publishable \|\| !preview \|\| hasError"/);

console.log("closet guest contracts passed");
