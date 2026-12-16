# ADR 0001 — TypeScript 版本分治（Vue 用 6.0.x，React 用 7.0.x）

- 状态：已采纳
- 日期：2026-12-17
- 相关计划风险：#1 TypeScript 7.0.2 兼容性

## 背景

计划要求统一使用 TypeScript 7.0.2（npm `latest`，原生编译器版本）。实际安装后验证：

```
pnpm exec vue-tsc --noEmit -p tsconfig.json
Error [ERR_PACKAGE_PATH_NOT_EXPORTED]: Package subpath './lib/tsc' is not defined by
"exports" in .../typescript/package.json
```

vue-tsc 3.4.2 通过 `require.resolve('typescript/lib/tsc')` 定位编译器入口，而 TypeScript 7 的
`package.json#exports` 不再暴露该子路径。`tsc` 本体（`pnpm exec tsc --version` → 7.0.2）工作正常，
因此问题只影响 **vue-tsc**（Vue SFC 类型检查与 `.d.ts` 生成），不影响纯 `tsc` 项目。

## 决策

| 包 | TypeScript | 理由 |
|---|---|---|
| `packages/ui-vue` | `~6.0.3` | 依赖 vue-tsc 做 SFC 类型检查与声明生成 |
| `apps/admin-vue` | `~6.0.3` | 同上 |
| `apps/agent-nuxt` | `~6.0.3` | `nuxt typecheck` 走 vue-tsc |
| `apps/console-react` | `^7.0.2` | 仅用 `tsc`，可吃原生编译器的速度红利 |
| `packages/tokens` | 根 `^7.0.2` | 只校验生成的 `.d.ts`，无 SFC |

版本用 `~6.0.3` 锁定在 6.0 补丁线，避免未来 6.x/7.x 混装导致 vue-tsc 再次断裂。

## 影响

- 正面：两个生态都拿到可用的类型检查链；React 侧保留 TS 7 的编译速度。
- 负面：仓库内存在两个 TypeScript 版本，IDE 需按包选择 workspace TS（`.vscode/settings.json` 已注明）。
- 后续：vue-tsc 支持 TS 7 后，逐包升级并删除本 ADR 的分治表。

## 验证方式

- `pnpm --filter @showcase/ui-vue typecheck` 退出码 0
- `pnpm --filter @showcase/console-react typecheck` 退出码 0
