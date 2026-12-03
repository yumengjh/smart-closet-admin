# Repository guidance

This repository is the standalone Smart Closet administration frontend. Use its existing Vue 3 and Element Plus component conventions for admin screens.

The Ant Design Vue requirement in the Smart Closet user client applies to `../smart-closet` only. It does not apply to this independent admin frontend.

## Menu icons (do not skip)

Sidebar menus come from the admin server (`ClosetNavigationBootstrap.seed(..., icon, ...)` and the menu editor), and their `icon` value such as `ri/timer-line` only renders if it is registered offline in `src/components/ReIcon/src/offlineIcon.ts` (an `import ... from "~icons/ri/<name>?raw"` plus a `["ri/<name>", ...]` entry). An unregistered name shows a blank space with no error. Whenever a new menu or page is added, or a seeded icon changes, register the icon here in the same change and check that the icon in the admin server seed and the registered key are spelled exactly the same. 2026-12-03: the 等待时间 page (`closet-eta`, `ri/timer-line`) shipped without its icon because of this.
