<script setup lang="ts">
import { ref } from "vue";
import GuestSettings from "./GuestSettings.vue";
import GuestShowcases from "./GuestShowcases.vue";
import GuestStats from "./GuestStats.vue";
import GuestVisits from "./GuestVisits.vue";

defineOptions({ name: "ClosetGuest" });
const tab = ref("settings");
</script>

<template>
  <div class="page-root space-y-4">
    <el-card shadow="never">
      <template #header>
        <div class="flex flex-wrap items-center gap-3">
          <div class="mr-auto">
            <h2 class="text-base font-semibold">游客体验</h2>
            <p class="text-xs text-[var(--el-text-color-secondary)]">
              没登录的人打开鱼搭时看到的内容和规则。游客看到的衣物、搭配、上身图、形象图、作品都来自展柜账号：在鱼搭里正常登录展柜账号制作内容，在这里预览并发布。
            </p>
          </div>
        </div>
      </template>

      <el-tabs v-model="tab">
        <el-tab-pane label="开关与限流" name="settings" lazy>
          <GuestSettings />
        </el-tab-pane>
        <el-tab-pane label="展柜" name="showcases" lazy>
          <GuestShowcases />
        </el-tab-pane>
        <el-tab-pane label="数据" name="stats" lazy>
          <GuestStats />
        </el-tab-pane>
        <el-tab-pane label="访问记录与封禁" name="visits" lazy>
          <GuestVisits />
        </el-tab-pane>
      </el-tabs>
    </el-card>
  </div>
</template>
