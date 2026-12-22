import { http } from "@/utils/http";
import type { ApiResponse } from "./user";

export type MenuType = "DIRECTORY" | "PAGE";

export type NavigationMenu = {
  id: string;
  parentId: string | null;
  code: string;
  title: string;
  routePath: string;
  componentKey:
    | "welcome"
    | "permission-page"
    | "menu-management"
    | "user-management"
    | "rbac-management"
    | "runtime-config"
    | "ip-rule-management"
    | "audit-log"
    | "announcement-management"
    | "resume-management"
    | "account-security"
    | "gc-management"
    | "sql-console"
    | "closet-registration"
    | "closet-account-events"
    | "closet-security-audit"
    | "closet-users"
    | "closet-insights"
    | "closet-dashboard"
    | "closet-ops"
    | "closet-exports"
    | "closet-templates"
    | "closet-samples"
    | "closet-style-terms"
    | "closet-feedback"
    | "closet-announcements"
    | "closet-guest"
    | "closet-models"
    | "closet-eta"
    | "closet-tryon"
    | "closet-billing-settings"
    | "closet-billing-tiers"
    | "closet-billing-products"
    | "closet-billing-redemptions"
    | "closet-billing-margin"
    | "closet-creation-templates"
    | "closet-creation-usage"
    | "closet-presets"
    | "closet-onboarding"
    | "closet-looks"
    | "closet-plays"
    | "closet-poses"
    | "closet-creation-showcases"
    | null;
  icon: string | null;
  sortOrder: number;
  menuType: MenuType;
  requiredPermission: string | null;
  visible: boolean;
  enabled: boolean;
  keepAlive: boolean;
  systemManaged: boolean;
  children: NavigationMenu[];
};

export type NavigationMenuPayload = Omit<
  NavigationMenu,
  "id" | "systemManaged" | "children"
>;

export const listMenus = () =>
  http.request<ApiResponse<NavigationMenu[]>>("get", "/navigation/menus");

export const createMenu = (data: NavigationMenuPayload) =>
  http.request<ApiResponse<NavigationMenu>>("post", "/navigation/menus", {
    data
  });

export const updateMenu = (id: string, data: NavigationMenuPayload) =>
  http.request<ApiResponse<NavigationMenu>>("put", `/navigation/menus/${id}`, {
    data
  });

export const setMenuEnabled = (id: string, enabled: boolean) =>
  http.request<ApiResponse<NavigationMenu>>(
    "patch",
    `/navigation/menus/${id}/enabled`,
    { data: { enabled } }
  );

export const deleteMenu = (id: string) =>
  http.request<void>("delete", `/navigation/menus/${id}`);
