---
description: 运行类型检查和 lint，并修复发现的问题
allowed-tools: Bash(pnpm typecheck), Bash(pnpm lint), Read, Edit, Grep, Glob
---

对本项目执行质量检查：

1. 运行 `pnpm typecheck`。
2. 运行 `pnpm lint`。
3. 汇总所有错误与警告，按文件分组。
4. 对**明确的类型错误和 lint 错误**直接修复；涉及行为变更或不确定的警告，先说明再询问。
5. 修复后重新运行上述命令，直到通过。

注意：
- 不要用 `any`、`@ts-ignore`、`eslint-disable` 掩盖问题，除非确有充分理由并在回复中说明。
- 若错误来自缺失的测试配置（`tests/`、`vitest.config.ts`），不要凭空创建，先报告。
