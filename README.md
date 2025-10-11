# 任务管理平台（Task Board）

面向小团队的协作型任务管理 SaaS，Trello / Linear 的轻量版。

数据归属链：`Workspace → Project → Task`。能看见一个资源 = 你是它所在工作区的成员。

## 技术栈

- Next.js 14（App Router）+ React 18
- tRPC 10 + superjson
- PostgreSQL 16 + Prisma 5
- Redis 7 + BullMQ
- Vitest + Playwright

## 本地开发

```bash
docker compose up -d
pnpm install
pnpm prisma:generate
pnpm prisma:push
pnpm dev
```

环境变量见 `.env`（不入库）。
