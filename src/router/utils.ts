import {
  type RouterHistory,
  type RouteRecordRaw,
  type RouteComponent,
  RouterView,
  createWebHistory,
  createWebHashHistory
} from "vue-router";
import { router } from "./index";
import { h, isProxy, toRaw } from "vue";
import { useTimeoutFn } from "@vueuse/core";
import {
  isString,
  cloneDeep,
  isAllEmpty,
  intersection,
  storageLocal,
  isIncludeAllChildren
} from "@pureadmin/utils";
import { buildHierarchyTree } from "@/utils/tree";
import { userKey, type UserInfo } from "@/utils/auth";
import { type menuType, routerArrays } from "@/layout/types";
import { useMultiTagsStoreHook } from "@/store/modules/multiTags";
import { usePermissionStoreHook } from "@/store/modules/permission";
import { getAsyncRoutes, type NavigationRoute } from "@/api/routes";
import {
  filterRegisteredRoutePaths,
  toAsyncRouteRecords
} from "./navigation.mjs";

const RouteView = { render: () => h(RouterView) };

export const routeComponentRegistry: Record<
  NonNullable<NavigationRoute["componentKey"]>,
  RouteComponent
> = {
  welcome: () => import("@/views/welcome/index.vue"),
  "permission-page": () => import("@/views/permission/page/index.vue"),
  "menu-management": () => import("@/views/system/menu/index.vue"),
  "user-management": () => import("@/views/system/users/index.vue"),
  "rbac-management": () => import("@/views/system/rbac/index.vue"),
  "runtime-config": () => import("@/views/system/config/index.vue"),
  "ip-rule-management": () => import("@/views/system/ip-rules/index.vue"),
  "audit-log": () => import("@/views/system/audit/index.vue"),
  "announcement-management": () =>
    import("@/views/content/announcements/index.vue"),
  "resume-management": () => import("@/views/content/resume/index.vue"),
  "account-security": () => import("@/views/account/security/index.vue"),
  "gc-management": () => import("@/views/system/gc/index.vue"),
  "sql-console": () => import("@/views/system/sql-console/index.vue"),
  "closet-dashboard": () =>
    import("@/views/integrations/closet/dashboard/index.vue"),
  "closet-ops": () => import("@/views/integrations/closet/ops/index.vue"),
  "closet-exports": () =>
    import("@/views/integrations/closet/exports/index.vue"),
  "closet-templates": () =>
    import("@/views/integrations/closet/templates/index.vue"),
  "closet-samples": () =>
    import("@/views/integrations/closet/samples/index.vue"),
  "closet-style-terms": () =>
    import("@/views/integrations/closet/style-terms/index.vue"),
  "closet-feedback": () =>
    import("@/views/integrations/closet/feedback/index.vue"),
  "closet-announcements": () =>
    import("@/views/integrations/closet/announcements/index.vue"),
  "closet-guest": () => import("@/views/integrations/closet/guest/index.vue"),
  "closet-models": () => import("@/views/integrations/closet/models/index.vue"),
  "closet-eta": () => import("@/views/integrations/closet/eta/index.vue"),
  "closet-billing-settings": () =>
    import("@/views/integrations/closet/billing/Settings.vue"),
  "closet-billing-tiers": () =>
    import("@/views/integrations/closet/billing/Tiers.vue"),
  "closet-billing-products": () =>
    import("@/views/integrations/closet/billing/Products.vue"),
  "closet-billing-redemptions": () =>
    import("@/views/integrations/closet/billing/Redemptions.vue"),
  "closet-billing-margin": () =>
    import("@/views/integrations/closet/billing/Margin.vue"),
  "closet-creation-templates": () =>
    import("@/views/integrations/closet/creation/Templates.vue"),
  "closet-presets": () =>
    import("@/views/integrations/closet/presets/index.vue"),
  "closet-onboarding": () =>
    import("@/views/integrations/closet/onboarding/index.vue"),
  "closet-looks": () => import("@/views/integrations/closet/looks/index.vue"),
  "closet-plays": () => import("@/views/integrations/closet/plays/index.vue"),
  "closet-poses": () => import("@/views/integrations/closet/poses/index.vue"),
  "closet-creation-showcases": () =>
    import("@/views/integrations/closet/creation/Showcases.vue"),
  "closet-creation-usage": () =>
    import("@/views/integrations/closet/creation/Usage.vue"),
  "closet-tryon": () => import("@/views/integrations/closet/tryon/index.vue"),
  "closet-registration": () =>
    import("@/views/integrations/closet/registration/index.vue"),
  "closet-account-events": () =>
    import("@/views/integrations/closet/account-events/index.vue"),
  "closet-security-audit": () =>
    import("@/views/integrations/closet/security-audit/index.vue"),
  "closet-users": () => import("@/views/integrations/closet/users/index.vue"),
  "closet-insights": () =>
    import("@/views/integrations/closet/insights/index.vue")
};

function handRank(routeInfo: any) {
  const { name, path, parentId, meta } = routeInfo;
  return isAllEmpty(parentId)
    ? isAllEmpty(meta?.rank) ||
      (meta?.rank === 0 && name !== "Home" && path !== "/")
      ? true
      : false
    : false;
}

/** 按照路由中meta下的rank等级升序来排序路由 */
function ascending(arr: any[]) {
  arr.forEach((v, index) => {
    // 当rank不存在时，根据顺序自动创建，首页路由永远在第一位
    if (handRank(v)) v.meta.rank = index + 2;
  });
  return arr.sort(
    (a: { meta: { rank: number } }, b: { meta: { rank: number } }) => {
      return a?.meta.rank - b?.meta.rank;
    }
  );
}

/** 过滤meta中showLink为false的菜单 */
function filterTree(data: RouteComponent[]) {
  const newTree = cloneDeep(data).filter(
    (v: { meta: { showLink: boolean } }) => v.meta?.showLink !== false
  );
  newTree.forEach(
    (v: { children }) => v.children && (v.children = filterTree(v.children))
  );
  return newTree;
}

/** 过滤children长度为0的的目录，当目录下没有菜单时，会过滤此目录，目录没有赋予roles权限，当目录下只要有一个菜单有显示权限，那么此目录就会显示 */
function filterChildrenTree(data: RouteComponent[]) {
  const newTree = cloneDeep(data).filter(
    (v: any) => !v?.children || v.children.length !== 0
  );
  newTree.forEach(
    (v: { children }) => v.children && (v.children = filterTree(v.children))
  );
  return newTree;
}

/** 判断两个数组彼此是否存在相同值 */
function isOneOfArray(a: Array<string>, b: Array<string>) {
  return Array.isArray(a) && Array.isArray(b)
    ? intersection(a, b).length > 0
      ? true
      : false
    : true;
}

/** 从localStorage里取出当前登录用户的角色roles，过滤无权限的菜单 */
function filterNoPermissionTree(data: RouteComponent[]) {
  const currentRoles = storageLocal().getItem<UserInfo>(userKey)?.roles ?? [];
  const newTree = cloneDeep(data).filter((v: any) =>
    isOneOfArray(v.meta?.roles, currentRoles)
  );
  newTree.forEach(
    (v: any) => v.children && (v.children = filterNoPermissionTree(v.children))
  );
  return filterChildrenTree(newTree);
}

/** 通过指定 `key` 获取父级路径集合，默认 `key` 为 `path` */
function getParentPaths(value: string, routes: RouteRecordRaw[], key = "path") {
  // 深度遍历查找
  function dfs(routes: RouteRecordRaw[], value: string, parents: string[]) {
    for (let i = 0; i < routes.length; i++) {
      const item = routes[i];
      // 返回父级path
      if (item[key] === value) return parents;
      // children不存在或为空则不递归
      if (!item.children || !item.children.length) continue;
      // 往下查找时将当前path入栈
      parents.push(item.path);

      if (dfs(item.children, value, parents).length) return parents;
      // 深度遍历查找未找到时当前path 出栈
      parents.pop();
    }
    // 未找到时返回空数组
    return [];
  }

  return dfs(routes, value, []);
}

/** 查找对应 `path` 的路由信息 */
function findRouteByPath(path: string, routes: RouteRecordRaw[]) {
  let res = routes.find((item: { path: string }) => item.path == path);
  if (res) {
    return isProxy(res) ? toRaw(res) : res;
  } else {
    for (let i = 0; i < routes.length; i++) {
      if (
        routes[i].children instanceof Array &&
        routes[i].children.length > 0
      ) {
        res = findRouteByPath(path, routes[i].children);
        if (res) {
          return isProxy(res) ? toRaw(res) : res;
        }
      }
    }
    return null;
  }
}

/** 动态路由注册完成后，再添加全屏404（页面不存在）页面，避免刷新动态路由页面时误跳转到404页面 */
function addPathMatch() {
  if (!router.hasRoute("pathMatch")) {
    router.addRoute({
      path: "/:pathMatch(.*)*",
      name: "PageNotFound",
      component: () => import("@/views/error/404.vue"),
      meta: {
        title: "404",
        showLink: false
      }
    });
  }
}

/** 处理动态路由（后端返回的受控路由） */
function handleAsyncRoutes(routeList: NavigationRoute[]) {
  const routes = filterRegisteredRoutePaths(
    toAsyncRoutes(routeList),
    new Set(router.getRoutes().map(route => route.path))
  ) as RouteRecordRaw[];
  if (routes.length > 0) {
    formatFlatteningRoutes(routes).map((v: RouteRecordRaw) => {
      // 防止重复添加路由
      if (
        router.options.routes[0].children.findIndex(
          value => value.path === v.path
        ) !== -1
      ) {
        return;
      } else {
        // 切记将路由push到routes后还需要使用addRoute，这样路由才能正常跳转
        router.options.routes[0].children.push(v);
        // 最终路由进行升序
        ascending(router.options.routes[0].children);
        if (!router.hasRoute(v.name!)) router.addRoute("Home", v);
      }
    });
  }
  usePermissionStoreHook().handleWholeMenus(routes);
  if (!useMultiTagsStoreHook().getMultiTagsCache) {
    useMultiTagsStoreHook().handleTags("equal", [
      ...routerArrays,
      ...usePermissionStoreHook().flatteningRoutes.filter(
        v => v?.meta?.fixedTag
      )
    ]);
  }
  addPathMatch();
}

let initializingRoutes: Promise<typeof router> | undefined;

/** 初始化路由。接口异常时仍会保留静态首页并完成侧栏初始化。 */
function initRouter() {
  const permission = usePermissionStoreHook();
  if (permission.navigationLoaded) return Promise.resolve(router);
  if (initializingRoutes) return initializingRoutes;
  initializingRoutes = getAsyncRoutes()
    .then(({ data }) => handleAsyncRoutes(cloneDeep(data)))
    .catch(() => handleAsyncRoutes([]))
    .then(() => router)
    .finally(() => {
      initializingRoutes = undefined;
    });
  return initializingRoutes;
}

/**
 * 将多级嵌套路由处理成一维数组
 * @param routesList 传入路由
 * @returns 返回处理后的一维路由
 */
function formatFlatteningRoutes(routesList: RouteRecordRaw[]) {
  if (routesList.length === 0) return routesList;
  let hierarchyList = buildHierarchyTree(routesList);
  for (let i = 0; i < hierarchyList.length; i++) {
    if (hierarchyList[i].children) {
      hierarchyList = hierarchyList
        .slice(0, i + 1)
        .concat(hierarchyList[i].children, hierarchyList.slice(i + 1));
    }
  }
  return hierarchyList;
}

/**
 * 一维数组处理成多级嵌套数组（三级及以上的路由全部拍成二级，keep-alive 只支持到二级缓存）
 * https://github.com/pure-admin/vue-pure-admin/issues/67
 * @param routesList 处理后的一维路由菜单数组
 * @returns 返回将一维数组重新处理成规定路由的格式
 */
function formatTwoStageRoutes(routesList: RouteRecordRaw[]) {
  if (routesList.length === 0) return routesList;
  const newRoutesList: RouteRecordRaw[] = [];
  routesList.forEach((v: RouteRecordRaw) => {
    if (v.path === "/") {
      newRoutesList.push({
        component: v.component,
        name: v.name,
        path: v.path,
        redirect: v.redirect,
        meta: v.meta,
        children: []
      });
    } else {
      newRoutesList[0]?.children.push({ ...v });
    }
  });
  return newRoutesList;
}

/** 处理缓存路由（添加、删除、刷新） */
function handleAliveRoute({ name }: ToRouteType, mode?: string) {
  switch (mode) {
    case "add":
      usePermissionStoreHook().cacheOperate({
        mode: "add",
        name
      });
      break;
    case "delete":
      usePermissionStoreHook().cacheOperate({
        mode: "delete",
        name
      });
      break;
    case "refresh":
      usePermissionStoreHook().cacheOperate({
        mode: "refresh",
        name
      });
      break;
    default:
      usePermissionStoreHook().cacheOperate({
        mode: "delete",
        name
      });
      useTimeoutFn(() => {
        usePermissionStoreHook().cacheOperate({
          mode: "add",
          name
        });
      }, 100);
  }
}

/** 将后端受控菜单转换为 Vue Router 记录；未知组件键直接忽略。 */
export function toAsyncRoutes(routes: NavigationRoute[]): RouteRecordRaw[] {
  return toAsyncRouteRecords(
    routes,
    routeComponentRegistry,
    RouteView
  ) as RouteRecordRaw[];
}

/** 获取路由历史模式 https://next.router.vuejs.org/zh/guide/essentials/history-mode.html */
function getHistoryMode(routerHistory): RouterHistory {
  // len为1 代表只有历史模式 为2 代表历史模式中存在base参数 https://next.router.vuejs.org/zh/api/#%E5%8F%82%E6%95%B0-1
  const historyMode = routerHistory.split(",");
  const leftMode = historyMode[0];
  const rightMode = historyMode[1];
  // no param
  if (historyMode.length === 1) {
    if (leftMode === "hash") {
      return createWebHashHistory("");
    } else if (leftMode === "h5") {
      return createWebHistory("");
    }
  } //has param
  else if (historyMode.length === 2) {
    if (leftMode === "hash") {
      return createWebHashHistory(rightMode);
    } else if (leftMode === "h5") {
      return createWebHistory(rightMode);
    }
  }
}

/** 获取当前页面按钮级别的权限 */
function getAuths(): Array<string> {
  return router.currentRoute.value.meta.auths as Array<string>;
}

/** 是否有按钮级别的权限（根据路由`meta`中的`auths`字段进行判断）*/
function hasAuth(value: string | Array<string>): boolean {
  if (!value) return false;
  /** 从当前路由的`meta`字段里获取按钮级别的所有自定义`code`值 */
  const metaAuths = getAuths();
  if (!metaAuths) return false;
  const isAuths = isString(value)
    ? metaAuths.includes(value)
    : isIncludeAllChildren(value, metaAuths);
  return isAuths ? true : false;
}

function handleTopMenu(route) {
  if (route?.children && route.children.length > 1) {
    if (route.redirect) {
      return route.children.filter(cur => cur.path === route.redirect)[0];
    } else {
      return route.children[0];
    }
  } else {
    return route;
  }
}

/** 获取所有菜单中的第一个菜单（顶级菜单）*/
function getTopMenu(tag = false): menuType {
  const topMenu = handleTopMenu(
    usePermissionStoreHook().wholeMenus[0]?.children[0]
  );
  tag && useMultiTagsStoreHook().handleTags("push", topMenu);
  return topMenu;
}

export {
  hasAuth,
  getAuths,
  ascending,
  filterTree,
  initRouter,
  getTopMenu,
  addPathMatch,
  isOneOfArray,
  getHistoryMode,
  getParentPaths,
  findRouteByPath,
  handleAliveRoute,
  formatTwoStageRoutes,
  formatFlatteningRoutes,
  filterNoPermissionTree
};
