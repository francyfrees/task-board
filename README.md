# 【协流 】— 团队任务工作台（Task Board）

面向小团队的协作型任务管理 SaaS，Trello / Linear 的轻量版。

用户注册后创建工作区，邀请成员，在项目里管理任务。数据归属链是 `Workspace → Project → Task`，**能看见一个资源 = 你是它所在工作区的成员**，权限挂在成员关系上而不是用户上——同一个人在不同工作区可以有不同角色。

> 这是一个**普通的多用户协作 SaaS**，不是企业级多租户：没有租户级物理隔离，也没有 `orgId` 冗余 + RLS 那一套。设计取舍见 [`docs/decisions/`](docs/decisions/)。

## 在线体验

演示地址：<https://board.qiangmingliang.com/>

登录页已默认填入演示账号，也可以手动输入：

- 账号：`demo@xingyun.dev`
- 密码：`Demo@2026`

建议体验路径：

1. 进入「星云科技」工作区，在看板 / 列表视图间切换，并拖拽任务调整状态；
2. 打开任务详情添加评论或修改状态，另一个浏览器窗口可实时看到 SSE 推送；
3. 通过顶部通知抽屉、数据分析页查看通知、完成趋势与逾期统计。

> 演示环境的数据会被所有访客修改，仅用于功能体验。

## 功能

- **工作区与成员**：创建工作区、邮箱邀请、角色管理（`OWNER > ADMIN > MEMBER > VIEWER`）
- **项目与任务**：项目 key + 项目内自增编号（`ENG-42`），取号与插入在同一事务内完成，并发建卡不撞号
- **看板与列表**：看板按状态分列、支持跨列拖拽；列表支持游标分页、过滤与排序
- **协作**：评论、标签、指派、优先级、截止时间
- **实时**：SSE 推送工作区事件，任务创建 / 更新 / 删除 / 评论即时到达其他在线成员
- **通知**：站内通知 + BullMQ 邮件队列，Redis 不可用时降级为下次补发，不阻塞写操作
- **数据分析**：完成趋势、逾期统计、未分配任务
- **测试**：单元 / 集成 / E2E 三层，覆盖 `src/server` 核心逻辑

## 技术栈

| 层          | 选型                                |
| ----------- | ----------------------------------- |
| 框架        | Next.js 14（App Router）+ React 18  |
| API         | tRPC 10（fetch adapter）+ superjson |
| 数据        | PostgreSQL 16 + Prisma 5            |
| 队列 / 缓存 | Redis 7 + BullMQ                    |
| 实时        | SSE + 进程内事件总线                |
| 校验        | zod（input + env）                  |
| 测试        | Vitest + Playwright                 |
| 部署        | Docker 多阶段构建 + Compose + Nginx |

## 环境变量

项目按用途分了四份 env 文件，全部被 `.gitignore` 忽略，不进仓库。

**`.env`（本地开发）**

| 变量                   | 说明                                                       |
| ---------------------- | ---------------------------------------------------------- |
| `DATABASE_URL`         | `postgresql://saas:saas@localhost:5547/saas?schema=public` |
| `REDIS_URL`            | `redis://localhost:6547`                                   |
| `SESSION_SECRET`       | 会话签名密钥，**至少 32 字符**，否则启动即报错             |
| `NEXT_PUBLIC_APP_NAME` | 页面标题                                                   |

**`.env.test`（集成测试）**、**`.env.e2e`（Playwright）** 结构相同，只是 `DATABASE_URL` 分别指向 `saas_test` / `saas_e2e`，Redis 用不同 db 编号避免串数据。

**`.env.prod`（生产）** 额外包含 `APP_PORT`、`POSTGRES_USER`、`POSTGRES_PASSWORD`、`POSTGRES_DB`。

## 快速开始

```bash
git clone https://github.com/francyfrees/task-board.git
cd task-board

# 先按上边准备好 .env
docker compose up -d        # PostgreSQL :5547、Redis :6547
pnpm install
pnpm prisma:generate
pnpm prisma:push            # 开发期直接同步 schema
pnpm dev                    # http://localhost:3000
```

验证数据库连通：

```bash
curl "http://localhost:3000/api/trpc/health.ping"
```

```json
{ "result": { "data": { "json": { "ok": true, "database": "up" } } } }
```

### 运行测试

```bash
pnpm test:migrate           # 建 saas_test 库并执行迁移
pnpm test:unit              # 纯逻辑，不依赖数据库
pnpm test:integration       # tRPC + 真实数据库

pnpm test:e2e:migrate       # 建 saas_e2e 库并执行迁移
pnpm test:e2e               # Playwright，自动启动 :3210
```

## 常用命令

```bash
pnpm dev              # 开发服务
pnpm build            # 生产构建（含 worker 打包）
pnpm typecheck        # tsc --noEmit
pnpm test             # 单元 + 集成

pnpm prisma:generate  # 生成 Prisma Client
pnpm prisma:push      # 同步 schema 到本地库
pnpm prisma:migrate   # 生成 migration
pnpm prisma:deploy    # 执行已提交的 migration
pnpm prisma:studio    # 打开 Prisma Studio

pnpm seed             # 写入演示数据
pnpm seed -- --verify # 校验演示数据
```

## 目录结构

```
task-board/
├── src/
│   ├── app/
│   │   ├── api/trpc/[trpc]/route.ts                        # tRPC HTTP 入口
│   │   ├── api/realtime/workspaces/[slug]/events/route.ts  # SSE 订阅
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── providers.tsx
│   │   └── styles/
│   │       ├── globals.css
│   │       └── loading.css
│   ├── components/
│   │   ├── app-root.tsx                # 顶层：登录态 → 登录页 / 工作区
│   │   ├── auth-screen.tsx             # 注册与登录
│   │   ├── workspace-app.tsx           # 工作区外壳：导航、项目切换
│   │   ├── board-view.tsx              # 看板视图，跨列拖拽
│   │   ├── list-view.tsx               # 列表视图，过滤与排序
│   │   ├── dashboard-view.tsx          # 数据分析
│   │   ├── notification-drawer.tsx     # 通知抽屉
│   │   └── ui.tsx                      # 通用小组件
│   ├── config/base-path.ts             # TRPC_URL / REALTIME_URL
│   ├── hooks/use-workspace-realtime.ts # SSE 客户端订阅
│   ├── trpc/react.ts                   # createTRPCReact<AppRouter>
│   ├── env.ts                          # 环境变量校验（缺失即崩）
│   └── server/
│       ├── db.ts                       # Prisma Client 单例
│       ├── trpc.ts                     # context + public/protectedProcedure
│       ├── auth/
│       │   ├── password.ts             # 密码哈希与校验
│       │   ├── session.ts              # HMAC 签名 cookie 会话
│       │   ├── rbac.ts                 # hasRoleAtLeast
│       │   └── workspace-access.ts     # requireMembership
│       ├── domain/
│       │   ├── task-status.ts          # 状态机与合法迁移
│       │   └── cursor.ts               # 游标分页编解码
│       ├── realtime/
│       │   ├── events.ts               # 事件类型定义
│       │   ├── event-bus.ts            # 进程内事件总线
│       │   └── sse.ts                  # SSE 编码
│       ├── notifications/
│       │   ├── notification-service.ts # 通知写入与去重
│       │   ├── mail-queue.ts           # BullMQ 队列
│       │   └── mail-worker.ts          # 邮件 worker 入口
│       └── routers/
│           ├── _app.ts                 # 根 router
│           ├── auth.ts                 # 注册 / 登录 / me / logout
│           ├── health.ts               # health.ping
│           ├── workspaces.ts           # 工作区 / 成员 / 邀请
│           ├── projects.ts             # 项目 CRUD
│           ├── tasks.ts                # 任务 CRUD / 状态 / 标签 / 评论
│           ├── analytics.ts            # 完成趋势、逾期统计
│           └── notifications.ts        # 通知列表与已读
├── prisma/
│   ├── schema.prisma                   # 数据模型（唯一真相源）
│   ├── migrations/
│   ├── seed.ts                         # 演示数据入口
│   └── seed/
│       ├── catalog.ts                  # 静态数据：用户 / 工作区 / 项目
│       ├── generate.ts                 # 任务、评论、通知生成
│       ├── rng.ts                      # 可复现随机数
│       └── verify.ts                   # 数据自校验
├── tests/
│   ├── unit/                           # 状态机、游标、RBAC、密码、会话、事件总线
│   ├── integration/                    # tRPC + 真实数据库
│   └── e2e/critical-path.spec.ts       # Playwright 关键路径
├── docs/
│   ├── architecture.md                 # 组件视图、时序、ER、部署拓扑
│   ├── api-design.md                   # 接口契约
│   └── decisions/                      # ADR-001 ~ 005
├── queries/query.sql                   # 本地 SQL 临时目录（compose 挂载）
├── Dockerfile                          # 多阶段：base / deps / builder / migration / runner
├── docker-compose.yml                  # 开发：PostgreSQL :5547 + Redis :6547
├── docker-compose.prod.yml             # 生产：migrate / web :3100 / worker
├── next.config.mjs                     # basePath 校验
├── vitest.config.ts                    # unit / integration 双 project
├── playwright.config.ts                # E2E，独立 saas_e2e 库
├── pnpm-workspace.yaml
└── tsconfig.json
```

## 设计文档

建议按这个顺序读：

1. [`prisma/schema.prisma`](prisma/schema.prisma) —— 数据模型，重点看 `User / Workspace / Membership / Project / Task`
2. [`docs/architecture.md`](docs/architecture.md) —— 组件视图、请求时序、ER 图、部署拓扑
3. [`docs/api-design.md`](docs/api-design.md) —— 授权、分页、错误信封、幂等与乐观锁
4. [`docs/decisions/`](docs/decisions/) —— 五条关键决策：协作模型、同步优先、tRPC、软删除、UUID 主键

几条贯穿全项目的约束：

- **授权不信任前端传入的归属**。客户端只传 `projectId`，服务端从库查出 `workspaceId` 再验成员身份，统一走 `requireMembership()`
- **内容实体软删除**（`Project` / `Task` / `Comment` 带 `deletedAt`），账号与成员关系硬删除
- **状态流转必须过状态机**：`BACKLOG → TODO → IN_PROGRESS → IN_REVIEW → DONE`，另有 `CANCELLED`，`DONE` 只能回 `IN_REVIEW`
- **写操作成功后广播实时事件**，通知走 `notifyWithoutBreakingMutation()`，不阻塞主流程

## API 试跑

tRPC 端点统一在 `/api/trpc/*`，请求体形如 `{"json": {...}}`。

注册并保存 httpOnly cookie：

```bash
curl -i -c /tmp/saas-cookie.txt \
  -X POST "http://localhost:3000/api/trpc/auth.register" \
  -H "content-type: application/json" \
  --data '{"json":{"email":"owner@example.com","password":"password123","name":"Owner"}}'
```

创建工作区、查看当前用户：

```bash
curl -b /tmp/saas-cookie.txt -X POST "http://localhost:3000/api/trpc/workspaces.create" \
  -H "content-type: application/json" \
  --data '{"json":{"name":"Acme Team","slug":"acme-team"}}'

curl -b /tmp/saas-cookie.txt "http://localhost:3000/api/trpc/auth.me"
```

创建项目、创建任务、流转状态：

```bash
curl -b /tmp/saas-cookie.txt -X POST "http://localhost:3000/api/trpc/projects.create" \
  -H "content-type: application/json" \
  --data '{"json":{"workspaceSlug":"acme-team","key":"ENG","name":"Engineering"}}'

curl -b /tmp/saas-cookie.txt -X POST "http://localhost:3000/api/trpc/tasks.create" \
  -H "content-type: application/json" \
  --data '{"json":{"workspaceSlug":"acme-team","projectKey":"ENG","title":"设计看板视图","priority":"HIGH","labelNames":["frontend","ui"]}}'

curl -b /tmp/saas-cookie.txt -X POST "http://localhost:3000/api/trpc/tasks.transition" \
  -H "content-type: application/json" \
  --data '{"json":{"workspaceSlug":"acme-team","projectKey":"ENG","number":1,"expectedVersion":1,"status":"TODO"}}'
```

读取看板与列表：

```bash
curl -g -b /tmp/saas-cookie.txt \
  "http://localhost:3000/api/trpc/tasks.board?input={\"json\":{\"workspaceSlug\":\"acme-team\",\"projectKey\":\"ENG\"}}"

curl -g -b /tmp/saas-cookie.txt \
  "http://localhost:3000/api/trpc/tasks.listView?input={\"json\":{\"workspaceSlug\":\"acme-team\",\"projectKey\":\"ENG\",\"limit\":20,\"sortField\":\"updatedAt\",\"sortDirection\":\"desc\"}}"
```

### 实时事件

订阅工作区事件流：

```bash
curl -N -b /tmp/saas-cookie.txt \
  "http://localhost:3000/api/realtime/workspaces/acme-team/events"
```

另开终端创建任务，事件流会收到 `task.created`；更新、拖拽、删除和评论同样会发布事件。

## 生产部署

生产拓扑把 Web、BullMQ worker 和数据库迁移拆成独立进程，默认监听 `3100`，不占用开发端口：

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
docker compose --env-file .env.prod -f docker-compose.prod.yml ps
curl "http://localhost:3100/api/trpc/health.ping"
```

`docker compose` 默认只读项目根目录的 `.env`，所以生产文件必须用 `--env-file` 显式指定。

查看迁移与 worker 日志：

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml logs migrate
docker compose --env-file .env.prod -f docker-compose.prod.yml logs worker
```

停止：

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml down
```

正式环境应在 `.env.prod` 中注入强密码、随机 `SESSION_SECRET` 以及托管 PostgreSQL / Redis 连接串，密钥不要提交到仓库。

### 子路径部署

`NEXT_PUBLIC_BASE_PATH` 在构建期生效：`""` 或 `/` 表示根路径，也支持 `/task-board` 这种前缀。修改后必须重新构建镜像，并且 nginx 的 `proxy_pass` 不能带结尾斜杠，否则前缀会被剥掉。

## License

[MIT](./LICENSE) © 2026 强明亮
