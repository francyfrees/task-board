import { Prisma, PrismaClient } from "@prisma/client";

import { hashPassword, verifyPassword } from "../src/server/auth/password";
import {
  DEMO_PASSWORD,
  EXPECTED,
  USERS,
  WORKSPACES,
} from "./seed/catalog";
import { buildDataset, summarize, type Dataset } from "./seed/generate";
import { verifyDatabase, type CheckResult } from "./seed/verify";

const WORKSPACE_SLUGS = WORKSPACES.map((workspace) => workspace.slug);
const DEMO_EMAILS = USERS.map((user) => user.email);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "0.0.0.0"]);

const prisma = new PrismaClient();

type Mode = "seed" | "dry-run" | "verify";

function parseArgs(): {
  mode: Mode;
  force: boolean;
  yes: boolean;
  allowForeign: boolean;
} {
  const args = new Set(process.argv.slice(2));
  return {
    mode: args.has("--verify") ? "verify" : args.has("--dry-run") ? "dry-run" : "seed",
    force: args.has("--force"),
    yes: args.has("--yes"),
    allowForeign: args.has("--allow-foreign"),
  };
}

function describeTarget(databaseUrl: string): { isLocal: boolean; label: string } {
  try {
    const url = new URL(databaseUrl);
    return {
      isLocal: LOCAL_HOSTS.has(url.hostname),
      label: `${url.hostname}:${url.port || "5432"}${url.pathname}`,
    };
  } catch {
    return { isLocal: false, label: "无法解析 DATABASE_URL" };
  }
}

function isMissingTable(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2021" || error.code === "P2022")
  );
}

async function readCounts(): Promise<{
  workspaces: number;
  projects: number;
  tasks: number;
  users: number;
  demoUsers: number;
  foreignWorkspaces: number;
}> {
  const [workspaces, projects, tasks, users, demoUsers, foreignWorkspaces] = await Promise.all([
    prisma.workspace.count(),
    prisma.project.count(),
    prisma.task.count(),
    prisma.user.count(),
    prisma.user.count({ where: { email: { in: DEMO_EMAILS } } }),
    prisma.workspace.count({ where: { slug: { notIn: WORKSPACE_SLUGS } } }),
  ]);

  return { workspaces, projects, tasks, users, demoUsers, foreignWorkspaces };
}

function assertDataset(dataset: Dataset): void {
  const summary = summarize(dataset);
  const problems: string[] = [];

  if (summary.users !== EXPECTED.users) problems.push(`users=${summary.users}`);
  if (summary.workspaces !== EXPECTED.workspaces) problems.push(`workspaces=${summary.workspaces}`);
  if (summary.memberships !== EXPECTED.memberships) problems.push(`memberships=${summary.memberships}`);
  if (summary.projects !== EXPECTED.projects) problems.push(`projects=${summary.projects}`);
  if (summary.tasks !== EXPECTED.taskRows) problems.push(`tasks=${summary.tasks}`);
  if (summary.visibleTasks !== EXPECTED.visibleTasks) problems.push(`visibleTasks=${summary.visibleTasks}`);
  if (summary.notifications !== EXPECTED.notifications) problems.push(`notifications=${summary.notifications}`);
  if (summary.comments < 400) problems.push(`comments=${summary.comments}`);
  if (summary.labels !== EXPECTED.labels) problems.push(`labels=${summary.labels}`);
  if (summary.invitations !== EXPECTED.invitations) problems.push(`invitations=${summary.invitations}`);
  if (summary.preferences !== EXPECTED.preferences) problems.push(`preferences=${summary.preferences}`);

  if (problems.length > 0) {
    throw new Error(`生成的数据集不符合预期：${problems.join("，")}`);
  }
}

async function forceTimestamps(
  tx: Prisma.TransactionClient,
  table: "tasks" | "comments",
  rows: readonly { id?: string; createdAt?: Date | string; updatedAt?: Date | string }[],
): Promise<void> {
  const values = rows.flatMap((row) => {
    if (!row.id || row.createdAt === undefined || row.updatedAt === undefined) {
      return [];
    }
    return [
      Prisma.sql`(${row.id}::uuid, ${new Date(row.createdAt)}::timestamptz, ${new Date(row.updatedAt)}::timestamptz)`,
    ];
  });

  if (values.length === 0) return;

  await tx.$executeRaw`
    UPDATE ${Prisma.raw(table)} AS t
    SET created_at = v.created_at,
        updated_at = v.updated_at
    FROM (VALUES ${Prisma.join(values)}) AS v(id, created_at, updated_at)
    WHERE t.id = v.id
  `;
}

async function writeDataset(dataset: Dataset, force: boolean): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('task-board-seed'))`;

      if (force) {
        await tx.workspace.deleteMany({ where: { slug: { in: WORKSPACE_SLUGS } } });
        await tx.user.deleteMany({ where: { email: { in: DEMO_EMAILS } } });

        const [workspacesLeft, usersLeft] = await Promise.all([
          tx.workspace.count({ where: { slug: { in: WORKSPACE_SLUGS } } }),
          tx.user.count({ where: { email: { in: DEMO_EMAILS } } }),
        ]);
        if (workspacesLeft > 0 || usersLeft > 0) {
          throw new Error("演示数据清理不完整，已回滚");
        }
      }

      await tx.user.createMany({ data: dataset.users });
      await tx.workspace.createMany({ data: dataset.workspaces });
      await tx.membership.createMany({ data: dataset.memberships });
      await tx.project.createMany({ data: dataset.projects });
      await tx.projectTaskCounter.createMany({ data: dataset.counters });
      await tx.label.createMany({ data: dataset.labels });
      await tx.task.createMany({ data: dataset.tasks });
      await tx.taskLabel.createMany({ data: dataset.taskLabels });
      await tx.comment.createMany({ data: dataset.comments });
      await tx.invitation.createMany({ data: dataset.invitations });
      await tx.notificationPreference.createMany({ data: dataset.preferences });
      await tx.notification.createMany({ data: dataset.notifications });

      await forceTimestamps(tx, "tasks", dataset.tasks);
      await forceTimestamps(tx, "comments", dataset.comments);
    },
    { timeout: 180_000, maxWait: 30_000 },
  );
}

function printChecks(checks: CheckResult[]): void {
  for (const check of checks) {
    const prefix = check.ok ? "[OK]  " : "[FAIL]";
    console.log(`${prefix} ${check.name}${check.detail ? ` — ${check.detail}` : ""}`);
  }
}

async function main(): Promise<void> {
  const { mode, force, yes, allowForeign } = parseArgs();
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL 未设置。请使用 pnpm seed:prod:* 或显式指定 DATABASE_URL 后运行。",
    );
  }

  const target = describeTarget(databaseUrl);
  console.log(`目标数据库：${target.label}`);
  console.log(`模式：${mode}`);

  if (mode === "verify") {
    const result = await verifyDatabase(prisma);
    printChecks(result.checks);
    if (!result.ok) {
      process.exitCode = 1;
      console.log("\n校验未通过。");
    } else {
      console.log("\n校验通过。");
    }
    return;
  }

  let counts: Awaited<ReturnType<typeof readCounts>>;
  try {
    counts = await readCounts();
  } catch (error) {
    if (isMissingTable(error)) {
      throw new Error("数据表不存在。请先执行 pnpm prisma:deploy:prod 应用 migration。");
    }
    throw error;
  }

  console.log(
    `当前数据：workspaces=${counts.workspaces} projects=${counts.projects} tasks=${counts.tasks} users=${counts.users}`,
  );

  if (mode === "dry-run") {
    if (!force && (counts.workspaces > 0 || counts.tasks > 0 || counts.demoUsers > 0)) {
      console.log("提示：数据库非空，正式写入需要 --force。");
    }
    const passwordHash = await hashPassword(DEMO_PASSWORD);
    const dataset = buildDataset({ now: new Date(), passwordHash });
    assertDataset(dataset);
    console.log("将写入的数据集：", summarize(dataset));
    console.log("干跑完成，未写入任何数据。");
    return;
  }

  if (!force && (counts.workspaces > 0 || counts.tasks > 0 || counts.demoUsers > 0)) {
    throw new Error("数据库不为空。确认要覆盖演示数据请加 --force。");
  }
  if (!target.isLocal && !yes) {
    throw new Error("目标是远端数据库，写入前必须显式加 --yes。");
  }
  if (force && counts.foreignWorkspaces > 0 && !allowForeign) {
    throw new Error(
      `检测到 ${counts.foreignWorkspaces} 个非演示工作区。为避免误删，--force 已中止；确认只清理演示数据可加 --allow-foreign。`,
    );
  }

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  if (!(await verifyPassword(DEMO_PASSWORD, passwordHash))) {
    throw new Error("密码哈希自检失败");
  }

  const dataset = buildDataset({ now: new Date(), passwordHash });
  assertDataset(dataset);
  console.log("将写入的数据集：", summarize(dataset));

  await writeDataset(dataset, force);
  console.log("\n写入完成。开始校验...\n");

  const result = await verifyDatabase(prisma);
  printChecks(result.checks);
  if (!result.ok) {
    process.exitCode = 1;
    console.log("\n数据已写入，但校验未通过，请检查上面的失败项。");
    return;
  }
  console.log("\n全部完成，校验通过。");
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`\n[seed] ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
