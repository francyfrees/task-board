---
description: Prisma 数据库工作流（同步 schema、生成 migration、查看数据）
argument-hint: "[push|migrate|deploy|studio|generate]"
allowed-tools: Bash(pnpm prisma:*), Bash(docker compose up:*), Bash(docker compose ps), Read, Edit, Write, Grep, Glob
---

处理 Prisma 相关任务，参数：`$ARGUMENTS`。

流程：

1. 先读 `prisma/schema.prisma` 和 `prisma/migrations/`，确认当前模型与迁移状态。
2. 根据参数执行：
   - `generate` → `pnpm prisma:generate`
   - `push` → `pnpm prisma:push`（仅开发期快速同步）
   - `migrate` → `pnpm prisma:migrate`（生成正式 migration）
   - `deploy` → `pnpm prisma:deploy`（生产/测试库执行已提交 migration）
   - `studio` → `pnpm prisma:studio`
   - 无参数 → 只做只读检查并汇报 schema 与 migration 是否一致

硬性规则：
- 修改 `schema.prisma` 后**必须**生成 migration，不能只改 schema。
- 命名约定：列 `@map("snake_case")`、表 `@@map("plural_snake")`、时间戳 `@db.Timestamptz(3)`。
- 内容实体（Project / Task / Comment）用 `deletedAt` 软删除；User / Membership 硬删除。
- 公开 ID 一律 UUID。
- 禁止执行 `prisma migrate reset` 或任何会清空数据库的命令；如确需，先向用户确认。
