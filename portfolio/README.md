# Portfolio 入口页

静态作品集入口页：串联三个项目、共享设计系统与工程实践。纯 HTML + CSS + 一个 ES 模块，不引入框架与构建步骤。

## 打开方式

页面引用已构建的令牌产物，因此先构建共享包：

```bash
pnpm install
pnpm run build:packages     # 生成 packages/tokens/dist/tokens.css
```

然后直接用浏览器打开 `portfolio/index.html`，或用任意静态服务器托管 `portfolio/` 目录。

可选的产物链接（同样需要先构建）：

- Storybook：`pnpm --filter @showcase/ui-vue build-storybook` → `packages/ui-vue/storybook-static/index.html`
- 令牌文档页：`packages/tokens/dist/tokens.html`

## 截图

截图由 `portfolio/scripts/capture.mjs` 生成，它复用各应用自带的 `@playwright/test`（通过 `createRequire` 从应用的 `node_modules` 解析），因此不需要给工作区新增依赖。

```bash
# 1. 启动目标应用（示例：agent-nuxt 的生产构建）
pnpm --filter @showcase/agent-nuxt run build
HOST=127.0.0.1 PORT=4179 NUXT_MOCK_SPEED=0 node apps/agent-nuxt/.output/server/index.mjs

# 2. 另一个终端里截图
node portfolio/scripts/capture.mjs agent-nuxt http://127.0.0.1:4179 portfolio/assets

# 3. 停止应用
```

`console-react` 与 `admin-vue` 同理（先 `pnpm run dev:console` / `pnpm run dev:admin`，再把对应地址传给脚本）。脚本会按应用内置的流程等待关键元素出现后再截图，输出到 `portfolio/assets/`。

浏览器安装：`pnpm --filter @showcase/console-react exec playwright install chromium`；默认 CDN 不可达时加 `PLAYWRIGHT_DOWNLOAD_HOST=https://npmmirror.com/mirrors/playwright`。

## 结构

| 文件                    | 说明                                             |
| ----------------------- | ------------------------------------------------ |
| `index.html`            | 页面结构：项目卡片、设计系统、工程实践、运行命令 |
| `styles.css`            | 样式，全部来自 `@showcase/tokens` 的 CSS 变量     |
| `main.js`               | 主题切换（持久化）与命令复制按钮                 |
| `assets/*.png`          | 三个应用的真实截图                               |
| `scripts/capture.mjs`   | 截图脚本                                         |
