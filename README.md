# 鱼搭管理平台

本仓库是鱼搭的**独立管理前端**，基于 `springboot-admin` 模板，使用 Vue 3 和 Element Plus。管理页面访问 Spring Boot 管理后端的 `/api/v1`，由管理后端以 HMAC 签名调用业务后端 `/api/manage/v1`。鱼搭集成默认关闭。用户另用 Vue 3 与 Ant Design Vue 的鱼搭用户端，LangGraph 助手随业务后端部署。

## 能管什么

| 页面               | 主要用途                                                                                 |
| ------------------ | ---------------------------------------------------------------------------------------- |
| 用户、注册与邀请   | 查业务用户及设备会话，按权限管理账号状态、注册模式、邀请码与使用次数                     |
| 模型调配           | 配置服务商、模型池和档位，查看健康、调用账本、尝试链、余额快照与告警                     |
| 衣物与动作         | 管理预设衣物、精选整套、镜头玩法、动作预设、动作敏感词及检查设置                                   |
| 收费与反馈         | 配置收费开关、商品、点数、权益和兑换码，跟进反馈并回复附带账号的反馈                     |
| 运行监控与安全审计 | 只读查看业务健康、队列、数据库、版本和任务。安全审计依权限查看账号、越权、管理和模型事件 |
| 大屏与数据导出     | 提供汇总趋势与指标，涉及用户时只用去标识的 `userKey`                                     |
| 平台管理           | 管理平台自己的用户、角色、权限、菜单、运行配置与审计日志                                 |

## 接入

管理后端负责账号认证、角色授权和 HMAC 签名。生产推荐由同源反向代理把管理前端的 `/api/v1/` 转给管理后端，共享密钥只配置在两台后端。完整参数见 [管理后端接入说明](https://github.com/yumengjh/smart-closet-admin-server/blob/main/docs/api/closet-integration.md)。

| 服务         | 设置                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| 鱼搭业务后端 | `CLOSET_MANAGEMENT_ENABLED=true`、`CLOSET_MANAGEMENT_KEY_ID`、`CLOSET_MANAGEMENT_SECRET`                                        |
| 管理后端     | `APP_CLOSET_ENABLED=true`、`APP_CLOSET_BASE_URL`、`APP_CLOSET_KEY_ID`、`APP_CLOSET_SECRET`。Key ID 与共享密钥分别和业务后端一致 |

## 开发

使用 Node.js 22.13+ 与 `package.json` 指定的 pnpm。先启动管理后端。

```bash
pnpm install
pnpm dev        # http://localhost:8849，开发代理默认连接 http://127.0.0.1:8081
pnpm typecheck
pnpm build
```

管理后端默认监听 `8080`。同机开发时可把管理后端的 `SERVER_PORT` 设为 `8081`，让业务后端保留 `8080`。如果管理后端使用其他端口，调整本项目的 `VITE_API_TARGET`。部署到静态站点见 [Semaphore 部署](docs/semaphore-deploy.md)。

## 菜单图标

菜单由后端下发，`icon` 字段使用本地注册的图标键（如 `ri/pulse-line`）。新增图标需在 `src/components/ReIcon/src/offlineIcon.ts` 注册。

## 相关仓库

| 仓库                                                                                                                                                                                             | 内容                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| [smart-closet-admin-server](https://github.com/yumengjh/smart-closet-admin-server)                                                                                                               | 管理平台后端（本平台的接口）                                                |
| [smart-closet](https://github.com/yumengjh/smart-closet)                                                                                                                                         | 鱼搭用户端                                                                  |
| [smart-closet-server-review](https://github.com/yumengjh/smart-closet-server-review)                                                                                                             | 鱼搭后端评审裁剪副本，管理接口契约见其 `docs/reference/management-api.yaml` |
| [smart-closet-mp](https://github.com/yumengjh/smart-closet-mp) · [yuda-website](https://github.com/yumengjh/yuda-website) · [smart-closet-promo](https://github.com/yumengjh/smart-closet-promo) | 小程序、官网、演示视频                                                      |

## 致谢

基于 [vue-pure-admin 精简版](https://github.com/pure-admin/pure-admin-thin)（MIT）。
