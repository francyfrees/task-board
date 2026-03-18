---
description: 运行测试（可指定 unit / integration / e2e / coverage）
argument-hint: "[unit|integration|e2e|coverage]"
allowed-tools: Bash(pnpm test:*), Bash(pnpm test), Bash(docker compose up:*), Bash(docker compose ps), Read, Grep, Glob
---

根据参数运行测试：`$ARGUMENTS`（缺省为全部 unit + integration）。

- `unit` → `pnpm test:unit`（不需要数据库）
- `integration` → 先确认 `docker compose ps` 中 PostgreSQL 可用；必要时 `docker compose up -d`；然后 `pnpm test:integration`
- `e2e` → `pnpm test:e2e`（Playwright 会自动启动 :3210 的 dev server）
- `coverage` → `pnpm test:coverage`
- 无参数 → `pnpm test`

执行前先检查测试基础设施是否存在：`tests/`、`vitest.config.ts`、`playwright.config.ts`。**当前仓库可能尚未包含这些文件**——如果缺失，直接报告缺失项并停止，不要自行编造测试或修改 `package.json` 脚本来「让它通过」。

测试失败时：给出失败用例、断言差异和根因判断；修复前先说明是产品代码问题还是测试本身问题。
