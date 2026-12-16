# 验收汇总

- 日期：2026-12-17
- 环境：Windows 11 · PowerShell 7.6.11 · Node v22.23.2 · pnpm 11.22.0 · registry `https://registry.npmmirror.com`
- 范围：M0 共享包、M1 `apps/admin-vue`、M2 `apps/console-react`、M3 `apps/agent-nuxt`、M4 作品集入口与文档
- 结论：全部通过类型检查、单元测试、lint 与生产构建；三个应用的 Playwright E2E 全部通过。**未部署、未推送远端。**

## 逐包结果

| 包 | typecheck | 单元测试 | lint | 生产构建 | E2E |
| --- | --- | --- | --- | --- | --- |
| `packages/tokens` | `tsc --noEmit` 退出 0 | `node --test` 8 / 8 | 全仓 0 warning | `dist/tokens.css` 19.3 kB + 类型 + 文档页 | — |
| `packages/ui-vue` | `vue-tsc --noEmit` 退出 0 | 10 文件 / 101 测试 | 0 warning | `dist/index.js` 36.9 kB + `dist/style.css` 31.6 kB + 声明；Storybook 静态构建成功 | — |
| `apps/admin-vue` | `vue-tsc --noEmit` 退出 0 | 13 文件 / 103 测试 | 0 warning | `dist/` 构建成功（仪表盘 ECharts chunk 563 kB，触发 >500 kB 警告） | **20 passed**（10 流程 × 桌面 1440×900 / 平板 1024×768） |
| `apps/console-react` | `tsc --noEmit` 退出 0 | 19 文件 / 135 测试 | 0 warning | `dist/` 构建成功 | **9 passed**（8 桌面流程 + 1 大屏 2560×1440） |
| `apps/agent-nuxt` | `nuxt typecheck` 退出 0 | 12 文件 / 116 测试 | 0 warning | `.output/`（Nitro）构建成功 | **11 passed** |

全仓命令（根目录）：`pnpm run typecheck` 退出 0 · `pnpm run test` 退出 0 · `pnpm exec oxlint --deny-warnings .` 退出 0 · `pnpm run build:apps` 退出 0。

## 验证方式

- 子任务自报的结果一律由主会话重跑命令复核后才计入本表。
- E2E：每个应用的 Playwright 配置自带端口（admin 5173 / console 5274 / agent 4173）且 `reuseExistingServer: false`，用 `pnpm exec vite --port … --strictPort` 或 Nitro 产物启动自己的服务，避免测到端口上已有的陌生进程。
- SSR / SEO（agent-nuxt）：启动 `.output/server/index.mjs` 实测——首页 61 KB HTML 含 canonical、`og:title`、JSON-LD、FAQPage 与 `h1`；`/chat` SSR 输出 48 KB；sitemap 3 条 URL；robots 禁止 `/api/`；`/api/chat/config` 返回 mock 配置。
- 作品集截图：`portfolio/assets/` 下 6 张真实截图（agent 3 张、console 2 张、admin 1 张），由 `portfolio/scripts/capture.mjs` 复用各应用已装的 `@playwright/test` 生成。

## 验收中发现并已修复的缺陷

1. **admin-vue E2E 首跑 14 / 20 失败**，三类根因：
   - 命令面板快捷键竞态——应用在 MSW Service Worker 启动完成后才挂载，`page.goto` 的 load 事件早于挂载，Ctrl+K 丢失。修复：`openApp` 等待 shell 出现后再返回。
   - 平板宽度下导航链接没有可访问名称——≤1120px 用 `display: none` 隐藏标签，链接只剩图标。修复：改为视觉隐藏（保留在无障碍树中），属应用缺陷。
   - 两条断言与实现不符——`amount` 列显式声明 `sortDescFirst: true`（首次点击为降序），`Reset columns` 恢复的是默认隐藏集（`Risk score` / `Owner` 默认隐藏）。修复：断言改为「首次降序 → 二次升序」，列可见性改用默认可见的 `Region` 列。
2. **console-react 关闭对话框后焦点落到 `body`**——Radix 默认 `onCloseAutoFocus` 只尝试聚焦不存在的 `Dialog.Trigger`（对话框由表格程序化打开）。修复：`LiveTable` 暴露 `focusGrid()`，`EventDialog` 用 `onCloseAutoFocus` 交还焦点，并补一条集成回归测试；E2E 时间轴用例的前置等待竞态一并修复。
3. **组件库内置中文串泄漏到 en-US 界面**——命令面板页脚提示、toast / 对话框可访问名称、Select / Tabs 回退值原先硬编码中文。修复：`packages/ui-vue` 新增 `labels` 接缝（`uiLabels` / `setUiLabels` / `resetUiLabels`，响应式，显式 props 优先），admin-vue 通过 `src/i18n/uiLabels.ts` 在启动与切换语言时同步。
4. **根脚本 `build:apps` 在 Windows 下不匹配任何项目**——`pnpm --filter './apps/*'` 配合 `pnpm -C` 时按原始工作目录解析路径。修复：根脚本与 CI 全部改为按包名过滤（`@showcase/admin-vue` / `@showcase/console-react` / `@showcase/agent-nuxt`）。
5. **console-react 告警流在告警增多时卡片被压扁、内容被裁**（用户验收时发现）——卡片带 `overflow: hidden`（用于把严重度色条裁到圆角内），这会把 flex 子项的自动最小尺寸置零，于是列表超高时压缩卡片而不是滚动。修复：`.feed__item` 加 `flex: 0 0 auto`，列表恢复滚动；新增 E2E 回归用例断言「列表溢出后没有任何卡片被裁剪」。

## 未验证与已知限制

- `apps/agent-nuxt`：`openai-compatible` 真实提供商路径未实测（默认走服务端确定性 Mock LLM）；工作流画布状态仅在内存；SSE 不支持 `Last-Event-ID` 断点续传。
- CI workflow（`.github/workflows/ci.yml`）未在 GitHub 上实际运行；本地验证的是同样的命令序列。
- 作品集入口页为静态页面，未部署到公网；仓库未推送远端。
- `packages/ui-vue/dist/test/a11y.d.ts` 是历史构建残留，本机删除操作被安全策略拦截；`dist/` 已被 gitignore，CI 从空目录构建不受影响。
- 本机 5174 端口被不属于本仓库的外部进程占用，因此 console-react 的 E2E 使用 5274。
- 三个应用的数据均为确定性 Mock 数据，没有后端；admin-vue 的审批决策与重置仅存在于页面内存，刷新即恢复种子数据。
