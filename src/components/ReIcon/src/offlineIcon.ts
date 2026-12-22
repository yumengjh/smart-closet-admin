// 这里存放本地图标，在 src/layout/index.vue 文件中加载，避免在首启动加载
import { getSvgInfo } from "@pureadmin/utils";
import { addIcon } from "@iconify/vue/dist/offline";

// https://icon-sets.iconify.design/ep/?keyword=ep
import EpHomeFilled from "~icons/ep/home-filled?raw";

// https://icon-sets.iconify.design/ri/?keyword=ri
import RiSettings3Line from "~icons/ri/settings-3-line?raw";
import RiRobot2Line from "~icons/ri/robot-2-line?raw";
import RiImageLine from "~icons/ri/image-line?raw";
import RiImageAddLine from "~icons/ri/image-add-line?raw";
import RiTimerLine from "~icons/ri/timer-line?raw";
import RiImageEditLine from "~icons/ri/image-edit-line?raw";
import RiBookOpenLine from "~icons/ri/book-open-line?raw";
import RiMoneyCnyCircleLine from "~icons/ri/money-cny-circle-line?raw";
import RiMagicLine from "~icons/ri/magic-line?raw";
import RiGalleryLine from "~icons/ri/gallery-line?raw";
import RiBarChartLine from "~icons/ri/bar-chart-line?raw";
import RiUserSettingsLine from "~icons/ri/user-settings-line?raw";
import RiShieldKeyholeLine from "~icons/ri/shield-keyhole-line?raw";
import RiMenuLine from "~icons/ri/menu-line?raw";
import RiToolsLine from "~icons/ri/tools-line?raw";
import RiGlobalLine from "~icons/ri/global-line?raw";
import RiFileList3Line from "~icons/ri/file-list-3-line?raw";
import RiDeleteBinLine from "~icons/ri/delete-bin-line?raw";
import RiTerminalBoxLine from "~icons/ri/terminal-box-line?raw";
import RiArticleLine from "~icons/ri/article-line?raw";
import RiNotification3Line from "~icons/ri/notification-3-line?raw";
import RiUser3Line from "~icons/ri/user-3-line?raw";
import RiLockPasswordLine from "~icons/ri/lock-password-line?raw";
import RiTShirtLine from "~icons/ri/t-shirt-line?raw";
import RiTShirt2Line from "~icons/ri/t-shirt-2-line?raw";
import RiBarChartBoxLine from "~icons/ri/bar-chart-box-line?raw";
import RiPulseLine from "~icons/ri/pulse-line?raw";
import RiComputerLine from "~icons/ri/computer-line?raw";
import RiDownload2Line from "~icons/ri/download-2-line?raw";
import RiCheckboxMultipleLine from "~icons/ri/checkbox-multiple-line?raw";
import RiGroupLine from "~icons/ri/group-line?raw";
import RiSearchLine from "~icons/ri/search-line?raw";
import RiCoupon3Line from "~icons/ri/coupon-3-line?raw";
import RiShieldCheckLine from "~icons/ri/shield-check-line?raw";
import RiPriceTag3Line from "~icons/ri/price-tag-3-line?raw";
import RiVidiconLine from "~icons/ri/vidicon-line?raw";
import RiFeedbackLine from "~icons/ri/feedback-line?raw";
import RiMegaphoneLine from "~icons/ri/megaphone-line?raw";
import RiUserSearchLine from "~icons/ri/user-search-line?raw";

// 后端菜单的 icon 字段使用这里注册的 key（如 ri/pulse-line），新增菜单图标需在此补充
const icons = [
  // Element Plus Icon: https://github.com/element-plus/element-plus-icons
  ["ep/home-filled", EpHomeFilled],
  // Remix Icon: https://github.com/Remix-Design/RemixIcon
  ["ri/settings-3-line", RiSettings3Line],
  ["ri/robot-2-line", RiRobot2Line],
  ["ri/image-line", RiImageLine],
  ["ri/image-add-line", RiImageAddLine],
  ["ri/image-edit-line", RiImageEditLine],
  ["ri/book-open-line", RiBookOpenLine],
  ["ri/money-cny-circle-line", RiMoneyCnyCircleLine],
  ["ri/magic-line", RiMagicLine],
  ["ri/gallery-line", RiGalleryLine],
  ["ri/bar-chart-line", RiBarChartLine],
  ["ri/user-settings-line", RiUserSettingsLine],
  ["ri/shield-keyhole-line", RiShieldKeyholeLine],
  ["ri/menu-line", RiMenuLine],
  ["ri/tools-line", RiToolsLine],
  ["ri/global-line", RiGlobalLine],
  ["ri/file-list-3-line", RiFileList3Line],
  ["ri/delete-bin-line", RiDeleteBinLine],
  ["ri/terminal-box-line", RiTerminalBoxLine],
  ["ri/article-line", RiArticleLine],
  ["ri/notification-3-line", RiNotification3Line],
  ["ri/user-3-line", RiUser3Line],
  ["ri/lock-password-line", RiLockPasswordLine],
  ["ri/t-shirt-line", RiTShirtLine],
  ["ri/t-shirt-2-line", RiTShirt2Line],
  ["ri/bar-chart-box-line", RiBarChartBoxLine],
  ["ri/pulse-line", RiPulseLine],
  ["ri/computer-line", RiComputerLine],
  ["ri/download-2-line", RiDownload2Line],
  ["ri/checkbox-multiple-line", RiCheckboxMultipleLine],
  ["ri/group-line", RiGroupLine],
  ["ri/search-line", RiSearchLine],
  ["ri/coupon-3-line", RiCoupon3Line],
  ["ri/shield-check-line", RiShieldCheckLine],
  ["ri/price-tag-3-line", RiPriceTag3Line],
  ["ri/vidicon-line", RiVidiconLine],
  ["ri/feedback-line", RiFeedbackLine],
  ["ri/timer-line", RiTimerLine],
  ["ri/megaphone-line", RiMegaphoneLine],
  ["ri/user-search-line", RiUserSearchLine]
];

icons.forEach(([name, icon]) => {
  addIcon(name as string, getSvgInfo(icon as string));
});
