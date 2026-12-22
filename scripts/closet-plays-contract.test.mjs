import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";

// Values created inside the vm context have their own prototypes; compare plain copies.
const plain = value => JSON.parse(JSON.stringify(value));
const read = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");
function loadTs(source, dependencies = {}) {
  const result = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  });
  const exports = {};
  vm.runInNewContext(result.outputText, {
    exports,
    require: name => {
      assert.ok(name in dependencies, `unexpected dependency ${name}`);
      return dependencies[name];
    }
  });
  return exports;
}
const calls = [];
const http = {
  http: {
    request: (...args) => {
      calls.push(args);
      return Promise.resolve({ data: {} });
    }
  }
};
const file = new File(["PNG"], "play.png", { type: "image/png" });

const api = loadTs(await read("src/api/closet/plays.ts"), {
  "@/utils/http": http
});
const filters = { page: 0, size: 48, status: "LISTED", category: "hair" };
const play = { name: "双马尾", category: "hair", prompt: "Change hair." };
for (const [name, args, method, path, data] of [
  ["getPlayCategories", [], "get", "/categories"],
  [
    "createPlayCategory",
    [{ key: "festival", name: "节日" }],
    "post",
    "/categories",
    { key: "festival", name: "节日" }
  ],
  [
    "editPlayCategory",
    ["a/b", { enabled: true }],
    "patch",
    "/categories/a%2Fb",
    { enabled: true }
  ],
  ["removePlayCategory", ["a/b"], "delete", "/categories/a%2Fb"],
  ["getPlays", [filters], "get", ""],
  ["createPlay", [play], "post", "", play],
  ["editPlay", ["id/1", { sort: 5 }], "patch", "/id%2F1", { sort: 5 }],
  ["removePlay", ["id/1"], "delete", "/id%2F1"],
  [
    "batchPlays",
    [["a", "b"], "LIST"],
    "post",
    "/batch",
    { ids: ["a", "b"], action: "LIST" }
  ],
  ["getPlayCover", ["id/1"], "get", "/id%2F1/cover"],
  ["putPlayCover", ["id/1", file], "put", "/id%2F1/cover"],
  ["removePlayCover", ["id/1"], "delete", "/id%2F1/cover"],
  ["getPlayStats", [7], "get", "/stats"]
]) {
  await api[name](...args);
  const [actualMethod, actualPath, options] = calls.at(-1);
  assert.equal(actualMethod, method, name);
  assert.equal(actualPath, `/closet/plays${path}`, name);
  if (data) assert.deepEqual(plain(options.data), data, name);
  if (name === "getPlays") assert.deepEqual(plain(options.params), filters);
  if (name === "getPlayStats")
    assert.deepEqual(plain(options.params), { days: 7 });
  if (name === "getPlayCover") assert.equal(options.responseType, "blob");
  if (name === "putPlayCover") {
    assert.equal(options.data, file, "cover upload sends raw bytes");
    assert.equal(options.headers["Content-Type"], "image/png");
  }
}

const logic = loadTs(
  await read("src/views/integrations/closet/plays/playLogic.ts")
);
const row = {
  id: "1",
  ...play,
  categoryEnabled: true,
  hint: null,
  restoreFace: true,
  selfPhoto: false,
  status: "LISTED",
  sort: 10,
  startsAtMs: 1000,
  endsAtMs: null
};
const form = logic.playForm(row);
assert.deepEqual(plain(logic.playChanges(row, form)), {}, "nothing changed");
assert.deepEqual(
  plain(
    logic.playChanges(row, {
      ...form,
      prompt: " Change\nhair now. ",
      startsAtMs: null,
      status: "UNLISTED"
    })
  ),
  { prompt: "Change hair now.", status: "UNLISTED", startsAtMs: 0 },
  "only changes are sent, on one line, and a cleared time is 0"
);
assert.equal(logic.playProblem(form), "");
for (const bad of [
  { name: " " },
  { name: "长".repeat(17) },
  { category: "" },
  { prompt: "" },
  { prompt: "长".repeat(501) },
  { hint: "长".repeat(61) },
  { endsAtMs: 1000 }
])
  assert.notEqual(
    logic.playProblem({ ...form, ...bad }),
    "",
    JSON.stringify(bad)
  );
assert.equal(logic.hiddenReason(row, 2000), "");
assert.equal(logic.hiddenReason(row, 500), "还没到开始时间");
assert.equal(
  logic.hiddenReason({ ...row, endsAtMs: 1500 }, 1500),
  "已过结束时间"
);
assert.equal(
  logic.hiddenReason({ ...row, categoryEnabled: false }, 2000),
  "分类已停用"
);
assert.equal(logic.hiddenReason({ ...row, status: "DRAFT" }, 500), "");
assert.equal(logic.duration(59.6), "1 分");
assert.equal(logic.duration(75), "1 分 15 秒");
assert.notEqual(logic.imageProblem({ type: "image/gif", size: 1 }), "");
assert.notEqual(logic.categoryProblem("Hair", "发型"), "");

for (const path of [
  "src/router/utils.ts",
  "src/api/routes.ts",
  "src/api/navigation.ts",
  "src/views/system/menu/index.vue"
])
  assert.ok((await read(path)).includes('"closet-plays"'), path);
const page = await read("src/views/integrations/closet/plays/index.vue");
assert.ok(page.includes('can("closet:plays:write")'));
console.log("Closet plays: API paths, form changes, visibility and routes.");
