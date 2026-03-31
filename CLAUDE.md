# CLAUDE.md

本文件为 Claude Code 提供本项目的上下文。**保持简洁、准确，与本仓库现状同步。**

## 项目定位

**团队任务工作台**（Trello / Linear 轻量版），一个普通的团队协作型 SaaS，**不是企业级多租户**。

- 用户注册 → 创建**工作区（Workspace）** → 邀请成员 → 在**项目（Project）**里管理**任务（Task）**。
- 数据归属链：`Workspace → Project → Task`。**能看见 = 你是该工作区成员**。
- 角色：`OWNER > ADMIN > MEMBER > VIEWER`，权限挂在 `Membership` 上（同一个人在不同工作区角色不同）。

## 技术栈

| 层        | 选型                                                            |
| --------- | --------------------------------------------------------------- |
| 框架      | Next.js 14（App Router）+ React 18                              |
| API       | tRPC 10（fetch adapter，入口 `/api/trpc`）+ superjson           |
| 数据      | PostgreSQL 16 + Prisma 5                                        |
| 队列/缓存 | Redis 7 + BullMQ（邮件通知 worker）                             |
| 实时      | SSE（`/api/realtime/workspaces/[slug]/events`）+ 进程内事件总线 |
| 校验      | zod（input 校验 + env 校验）                                    |
| 测试      | Vitest（unit/integration）+ Playwright（e2e）                   |
| 包管理    | pnpm 12（`packageManager` 已锁定）                              |

## 常用命令

```bash
# 开发
docker compose up -d          # PostgreSQL :5547、Redis :6547
pnpm install
pnpm prisma:generate
pnpm prisma:push              # 开发期同步 schema
pnpm dev                      # Next.js :3000

# 质量
pnpm typecheck                # tsc --noEmit
pnpm lint                     # next lint
pnpm test                     # unit + integration
pnpm test:unit                # 纯逻辑，不依赖数据库
pnpm test:integration         # tRPC + 真库（需先 docker compose up -d + pnpm test:migrate）
pnpm test:coverage            # 覆盖率（目标 src/server 80%+）
pnpm test:e2e                 # Playwright（自动启动 :3210）

# 数据库
pnpm prisma:migrate           # 开发期生成 migration
pnpm prisma:deploy            # 生产执行已提交 migration
pnpm prisma:studio            # 打开 Prisma Studio

# Worker / 生产
pnpm build                    # next build + esbuild 打包 worker
pnpm start:worker             # 运行 .worker/mail-worker.cjs
docker compose -f docker-compose.prod.yml up -d --build   # 生产拓扑 :3100
```

> 测试配置齐备：`tests/`（unit / integration / e2e）、`vitest.config.ts`、`playwright.config.ts`。env 文件按用途分开且都被 gitignore 忽略：`.env`（开发）、`.env.test`（集成测试，库 `saas_test`）、`.env.e2e`（E2E，库 `saas_e2e`）、`.env.prod`（生产）。跑测试前先执行 `pnpm test:migrate` / `pnpm test:e2e:migrate`。

## 演示数据（seed）

`prisma/seed.ts` 生成一套用于演示的中文数据（10 用户、2 工作区、7 个项目含 1 个软删除、250 任务、400+ 评论、32 通知）。生成逻辑在 `prisma/seed/`，校验在 `prisma/seed/verify.ts`。

```bash
# 本地（.env）
pnpm seed -- --dry-run
pnpm seed
pnpm seed -- --verify

# 生产（.env.prod；远端库写入必须 --yes）
pnpm prisma:status:prod
pnpm prisma:deploy:prod        # 迁移未应用时先执行
pnpm seed:prod:dry
pnpm seed:prod -- --yes
pnpm seed:prod:verify
pnpm seed:prod:force           # 覆盖演示数据（存在非演示工作区时会拒绝）

# 若数据库只在 Compose 网络内可达（migration 镜像已包含 seed 脚本）
docker compose -f docker-compose.prod.yml run --rm --entrypoint sh migrate \
  -lc "pnpm exec tsx prisma/seed.ts --yes"
```

- 主演示账号：`demo@xingyun.dev` / `Demo@2026`，所有种子用户共用该密码。
- `--force` 只删除已知演示 slug 与邮箱；库里存在其他工作区时需额外加 `--allow-foreign`。
- 脚本会校验编号计数器、任务编号连续性、逾期/未分配指标、`completedAt` 语义、标签归属、通知 data 与未读数。

## 子路径部署（basePath）

- 构建期通过 `NEXT_PUBLIC_BASE_PATH` 配置；`docker-compose.prod.yml` 默认传 `/task-board`，设为 `""` 或 `/` 表示部署在根路径。
- 格式严格校验：只接受 `""` / `/`（根路径）或 `/task-board` 这种写法（以 `/` 开头、不以 `/` 结尾）；其他格式会让构建/启动直接失败，不做静默修正。
- `next.config.mjs` 校验后通过 `env` 注入客户端。
- 客户端请求必须使用 `src/config/base-path.ts` 的 `TRPC_URL` / `REALTIME_URL`，**不要再写死 `/api/...`**。
- Next 在进入 route handler 前会剥掉 basePath，因此服务端 tRPC adapter 的 `endpoint` 固定为 `/api/trpc`；**客户端 URL 仍然必须带 `BASE_PATH`**。
- basePath 与 nginx 反向代理前缀必须同步修改。
- nginx 的 `proxy_pass http://127.0.0.1:3100;` **不能加结尾斜杠**，否则 `/task-board/` 前缀会被剥掉，接口 404。
- basePath 是构建期配置，修改后必须重新构建镜像。

## 目录结构

```
src/
├── app/
│   ├── api/trpc/[trpc]/route.ts             # tRPC HTTP 入口
│   ├── api/realtime/workspaces/[slug]/events/route.ts  # SSE 订阅
│   ├── layout.tsx / page.tsx / providers.tsx
│   └── styles/
├── components/                 # 客户端组件（多为 "use client"）
├── hooks/use-workspace-realtime.ts
├── trpc/react.ts               # createTRPCReact<AppRouter>
├── env.ts                      # zod 环境变量校验（缺失/非法直接崩）
└── server/
    ├── db.ts                   # Prisma Client 单例
    ├── trpc.ts                 # context + publicProcedure / protectedProcedure
    ├── auth/                   # password / session / rbac / workspace-access
    ├── domain/                 # 任务状态机、游标分页
    ├── realtime/               # 事件类型、事件总线、SSE 编码
    ├── notifications/          # 通知服务、BullMQ 队列、mail worker
    └── routers/                # auth / health / workspaces / projects / tasks / analytics / notifications
prisma/
├── schema.prisma               # 唯一数据模型真相源
└── migrations/
docs/
├── architecture.md             # 架构设计（先读这个）
├── api-design.md
└── decisions/                  # ADR-001 ~ 005
```

## 架构与硬约束

改动代码前先确认这些规则，它们是有 ADR 支撑的**有意设计**，不是可随意优化的细节：

1. **授权链路**：前端只传 `projectId`，服务端从库查出 `projectId → workspaceId`，再查 `Membership` 验证。**绝不接受前端传入的 `workspaceId` 作为授权依据**。统一走 `requireMembership()`（`src/server/auth/workspace-access.ts`）。
2. **角色门槛**：`hasRoleAtLeast(role, minimum)`（`src/server/auth/rbac.ts`）。读 = VIEWER，写 = MEMBER，管理 = ADMIN/OWNER。
3. **任务编号并发安全**：`ENG-42` 的序号来自 `ProjectTaskCounter`，**取号 + INSERT 必须在同一事务内**，否则并发会撞号。
4. **软删除**：`Project` / `Task` / `Comment` 用 `deletedAt` 软删除（ADR-004）。查询默认带 `deletedAt: null`。**User / Membership 是硬删除**。不要给内容实体加硬删除。
5. **公开 ID 一律 UUID**（ADR-005），不暴露自增主键。
6. **任务状态流转**必须经过 `canTransitionTaskStatus()`（`src/server/domain/task-status.ts`）。合法迁移：`BACKLOG→TODO→IN_PROGRESS→IN_REVIEW→DONE`，另可 `CANCELLED`，`DONE` 只能回 `IN_REVIEW`。
7. **tRPC procedure 是薄壳**：zod 解析 input → 调 service/领域函数 → 返回。领域逻辑不要写进 router。
8. **实时事件**：写操作成功后通过 `realtimeEventBus.publish()` 广播，payload 类型见 `src/server/realtime/events.ts`。事件总线是**进程内内存实现**，仅单实例有效；多实例部署需换 Redis Pub/Sub（尚未实现）。
9. **通知不阻塞主流程**：使用 `notifyWithoutBreakingMutation()`，邮件走 BullMQ，Redis 不可用时降级，不能因此让写操作失败。
10. **PostgreSQL 是唯一必填依赖**：启动即校验（fail-fast）；Redis 是可选降级层。

## 编码约定

- **路径别名**：`@/*` → `./src/*`，跨目录引用一律用别名。
- **TypeScript strict**，不要用 `any` 绕过类型；tRPC 的端到端类型是核心收益。
- **zod**：所有外部输入（tRPC input、env、路由参数）都要校验；枚举用 `z.nativeEnum()`。
- **Prisma 命名**：列名 `snake_case` 用 `@map`，表名用 `@@map`，时间戳统一 `Timestamptz(3)`（与 JS 毫秒精度对齐，游标分页不丢行）。
- **会话**：HMAC-SHA256 签名 cookie `saas_session`，无 NextAuth。`SESSION_SECRET` 少于 32 字符会在 `src/env.ts` 直接抛错。
- **注释与文档用中文**，风格与现有代码保持一致（解释「为什么」而不是复述代码）。
- **环境变量**：只通过 `src/env.ts` 读取，不要散落 `process.env`（`NEXT_PUBLIC_*` 除外）。

## 变更检查清单

完成任何改动后：

1. `pnpm typecheck` 通过
2. `pnpm lint` 通过
3. 涉及 `src/server/**` 时，确认授权、软删除、事务、实时事件四件事没有被破坏
4. 涉及 `prisma/schema.prisma` 时，生成 migration（`pnpm prisma:migrate`），不要只改 schema 就结束

## 不要做

- 不要为「多租户」引入 `orgId` / RLS / 按租户分库——这个项目明确不走那条路。
- 不要在前端做权限判断并当作安全边界（仅可用于 UI 隐藏）。
- 不要绕过 `requireMembership()`、`canTransitionTaskStatus()` 另写一套。
- 不要在 `src/components` 里直接访问 Prisma 或 Node 专属 API。
- 不要提交 `.env`、`.env.prod` 中的真实密钥。
