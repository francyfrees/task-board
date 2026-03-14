import { Prisma, PrismaClient } from "@prisma/client";

import { DEMO_EMAIL, EXPECTED } from "./catalog";

export type CheckResult = {
  name: string;
  ok: boolean;
  detail?: string;
};

type CountRow = { value: number };
type OverviewRow = {
  total: number;
  done: number;
  cancelled: number;
  overdue: number;
  unassigned: number;
  completed_30d: number;
  distinct_updated: number;
};

async function scalar(prisma: PrismaClient, query: Prisma.Sql): Promise<number> {
  const rows = await prisma.$queryRaw<CountRow[]>(query);
  return Number(rows[0]?.value ?? 0);
}

export async function verifyDatabase(
  prisma: PrismaClient,
): Promise<{ ok: boolean; checks: CheckResult[] }> {
  const checks: CheckResult[] = [];
  const add = (name: string, ok: boolean, detail?: string) => {
    checks.push({ name, ok, detail });
  };

  const [
    users,
    workspaces,
    memberships,
    projects,
    visibleProjects,
    deletedProjects,
    archivedProjects,
    tasks,
    visibleTasks,
    comments,
    labels,
    notifications,
    invitations,
    preferences,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.workspace.count(),
    prisma.membership.count(),
    prisma.project.count(),
    prisma.project.count({ where: { deletedAt: null } }),
    prisma.project.count({ where: { deletedAt: { not: null } } }),
    prisma.project.count({ where: { archivedAt: { not: null } } }),
    prisma.task.count(),
    prisma.task.count({
      where: { deletedAt: null, project: { deletedAt: null } },
    }),
    prisma.comment.count(),
    prisma.label.count(),
    prisma.notification.count(),
    prisma.invitation.count(),
    prisma.notificationPreference.count(),
  ]);

  add("用户数量", users === EXPECTED.users, `${users} / ${EXPECTED.users}`);
  add("工作区数量", workspaces === EXPECTED.workspaces, `${workspaces} / ${EXPECTED.workspaces}`);
  add("成员关系数量", memberships === EXPECTED.memberships, `${memberships} / ${EXPECTED.memberships}`);
  add("项目行数", projects === EXPECTED.projects, `${projects} / ${EXPECTED.projects}`);
  add("可见项目数", visibleProjects === EXPECTED.visibleProjects, `${visibleProjects} / ${EXPECTED.visibleProjects}`);
  add("软删除项目数", deletedProjects === 1, `${deletedProjects} / 1`);
  add("归档项目数（应为 0）", archivedProjects === 0, `${archivedProjects} / 0`);
  add("任务行数", tasks === EXPECTED.taskRows, `${tasks} / ${EXPECTED.taskRows}`);
  add("可见任务数", visibleTasks === EXPECTED.visibleTasks, `${visibleTasks} / ${EXPECTED.visibleTasks}`);
  add("评论数量 ≥ 400", comments >= 400, `${comments}`);
  add("标签数量", labels === EXPECTED.labels, `${labels} / ${EXPECTED.labels}`);
  add("通知数量", notifications === EXPECTED.notifications, `${notifications} / ${EXPECTED.notifications}`);
  add("邀请数量", invitations === EXPECTED.invitations, `${invitations} / ${EXPECTED.invitations}`);
  add("通知偏好数量", preferences === EXPECTED.preferences, `${preferences} / ${EXPECTED.preferences}`);

  const counterMismatches = await scalar(
    prisma,
    Prisma.sql`
      SELECT count(*)::int AS value
      FROM (
        SELECT p.id
        FROM projects p
        LEFT JOIN project_task_counters c ON c.project_id = p.id
        LEFT JOIN tasks t ON t.project_id = p.id
        GROUP BY p.id, c.next_number
        HAVING c.next_number IS DISTINCT FROM COALESCE(max(t.number), 0) + 1
      ) mismatched
    `,
  );
  add("任务编号计数器一致", counterMismatches === 0, `${counterMismatches} 个不一致项目`);

  const numberGaps = await scalar(
    prisma,
    Prisma.sql`
      SELECT count(*)::int AS value
      FROM (
        SELECT p.id
        FROM projects p
        JOIN tasks t ON t.project_id = p.id
        GROUP BY p.id
        HAVING max(t.number) <> count(*)
      ) gapped
    `,
  );
  add("任务编号连续", numberGaps === 0, `${numberGaps} 个项目编号不连续`);

  const ownerProblems = await scalar(
    prisma,
    Prisma.sql`
      SELECT count(*)::int AS value
      FROM (
        SELECT w.id
        FROM workspaces w
        LEFT JOIN memberships m ON m.workspace_id = w.id AND m.role = 'OWNER'
        GROUP BY w.id
        HAVING count(m.id) <> 1
      ) bad
    `,
  );
  add("每个工作区恰好一个 OWNER", ownerProblems === 0, `${ownerProblems} 个工作区异常`);

  const demoWorkspace = await prisma.$queryRaw<{ value: string }[]>`
    SELECT w.slug AS value
    FROM memberships m
    JOIN users u ON u.id = m.user_id
    JOIN workspaces w ON w.id = m.workspace_id
    WHERE u.email = ${DEMO_EMAIL}
    ORDER BY m.joined_at ASC
    LIMIT 1
  `;
  add(
    "主账号默认工作区为 xingyun-tech",
    demoWorkspace[0]?.value === "xingyun-tech",
    demoWorkspace[0]?.value ?? "无",
  );

  const defaultProject = await prisma.$queryRaw<{ value: string }[]>`
    SELECT p.key AS value
    FROM projects p
    JOIN workspaces w ON w.id = p.workspace_id
    WHERE w.slug = 'xingyun-tech' AND p.deleted_at IS NULL
    ORDER BY p.archived_at ASC, p.created_at ASC
    LIMIT 1
  `;
  add(
    "星云默认项目为 CORE",
    defaultProject[0]?.value === "CORE",
    defaultProject[0]?.value ?? "无",
  );

  const statusProblems = await scalar(
    prisma,
    Prisma.sql`
      SELECT count(*)::int AS value
      FROM tasks
      WHERE (status = 'DONE' AND completed_at IS NULL)
         OR (status <> 'DONE' AND completed_at IS NOT NULL)
    `,
  );
  add("DONE 与 completedAt 一致", statusProblems === 0, `${statusProblems} 条异常`);

  const overview = await prisma.$queryRaw<OverviewRow[]>`
    SELECT
      count(*)::int AS total,
      count(*) FILTER (WHERE t.status = 'DONE')::int AS done,
      count(*) FILTER (WHERE t.status = 'CANCELLED')::int AS cancelled,
      count(*) FILTER (
        WHERE t.due_date < now() AND t.status NOT IN ('DONE', 'CANCELLED')
      )::int AS overdue,
      count(*) FILTER (WHERE t.assignee_id IS NULL)::int AS unassigned,
      count(*) FILTER (
        WHERE t.completed_at >= timezone('UTC', now())::date - interval '29 days'
          AND t.completed_at < timezone('UTC', now())::date + interval '1 day'
      )::int AS completed_30d,
      count(DISTINCT t.updated_at)::int AS distinct_updated
    FROM tasks t
    JOIN projects p ON p.id = t.project_id
    WHERE p.deleted_at IS NULL AND t.deleted_at IS NULL
  `;
  const metrics = overview[0]!;
  add("逾期任务数 = 7", metrics.overdue === 7, `${metrics.overdue}`);
  add("未分配任务数 = 9", metrics.unassigned === 9, `${metrics.unassigned}`);
  add("最近 30 天完成数 > 0", metrics.completed_30d > 0, `${metrics.completed_30d}`);
  add(
    "updatedAt 足够分散（> 150）",
    metrics.distinct_updated > 150,
    `${metrics.distinct_updated} 个不同值`,
  );

  const assigneeProblems = await scalar(
    prisma,
    Prisma.sql`
      SELECT count(*)::int AS value
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      LEFT JOIN memberships m
        ON m.workspace_id = p.workspace_id AND m.user_id = t.assignee_id
      WHERE t.assignee_id IS NOT NULL AND m.id IS NULL
    `,
  );
  add("任务负责人均为工作区成员", assigneeProblems === 0, `${assigneeProblems} 条越权`);

  const labelProblems = await scalar(
    prisma,
    Prisma.sql`
      SELECT count(*)::int AS value
      FROM task_labels tl
      JOIN tasks t ON t.id = tl.task_id
      JOIN projects p ON p.id = t.project_id
      JOIN labels l ON l.id = tl.label_id
      WHERE p.workspace_id <> l.workspace_id
    `,
  );
  add("任务标签与工作区匹配", labelProblems === 0, `${labelProblems} 条跨工作区标签`);

  const notificationProblems = await scalar(
    prisma,
    Prisma.sql`
      SELECT count(*)::int AS value
      FROM notifications
      WHERE NOT (data ? 'taskId' AND data ? 'taskNumber' AND data ? 'projectKey')
         OR email_status IN ('PENDING', 'QUEUED')
    `,
  );
  add("通知 data 完整且无待发送邮件", notificationProblems === 0, `${notificationProblems} 条异常`);

  const unreadRows = await prisma.$queryRaw<{ slug: string; unread: number }[]>`
    SELECT w.slug AS slug, count(*) FILTER (WHERE n.read_at IS NULL)::int AS unread
    FROM notifications n
    JOIN workspaces w ON w.id = n.workspace_id
    GROUP BY w.slug
  `;
  const unreadMap = new Map(unreadRows.map((row) => [row.slug, Number(row.unread)]));
  add(
    "星云未读通知 = 6",
    unreadMap.get("xingyun-tech") === 6,
    `${unreadMap.get("xingyun-tech") ?? 0}`,
  );
  add(
    "轨道未读通知 = 2",
    unreadMap.get("orbit-studio") === 2,
    `${unreadMap.get("orbit-studio") ?? 0}`,
  );

  const duplicateTitles = await scalar(
    prisma,
    Prisma.sql`
      SELECT count(*)::int AS value
      FROM (
        SELECT project_id, title
        FROM tasks
        GROUP BY project_id, title
        HAVING count(*) > 1
      ) duplicated
    `,
  );
  add("同一项目内任务标题不重复", duplicateTitles === 0, `${duplicateTitles} 组重复`);

  const [taskTexts, commentTexts] = await Promise.all([
    prisma.task.findMany({ select: { title: true, description: true } }),
    prisma.comment.findMany({ select: { body: true } }),
  ]);
  const placeholderPattern = /\{|\}|undefined|NaN|TODO|Lorem/;
  const placeholderCount =
    taskTexts.filter(
      (task) =>
        placeholderPattern.test(task.title) ||
        (task.description !== null && placeholderPattern.test(task.description)),
    ).length +
    commentTexts.filter((comment) => placeholderPattern.test(comment.body)).length;
  add("无占位符/模板残留", placeholderCount === 0, `${placeholderCount} 条`);

  const xingyunOverview = await prisma.$queryRaw<OverviewRow[]>`
    SELECT
      count(*)::int AS total,
      count(*) FILTER (WHERE t.status = 'DONE')::int AS done,
      count(*) FILTER (WHERE t.status = 'CANCELLED')::int AS cancelled,
      count(*) FILTER (
        WHERE t.due_date < now() AND t.status NOT IN ('DONE', 'CANCELLED')
      )::int AS overdue,
      count(*) FILTER (WHERE t.assignee_id IS NULL)::int AS unassigned,
      count(*) FILTER (
        WHERE t.completed_at >= timezone('UTC', now())::date - interval '29 days'
          AND t.completed_at < timezone('UTC', now())::date + interval '1 day'
      )::int AS completed_30d,
      count(DISTINCT t.updated_at)::int AS distinct_updated
    FROM tasks t
    JOIN projects p ON p.id = t.project_id
    JOIN workspaces w ON w.id = p.workspace_id
    WHERE w.slug = 'xingyun-tech' AND p.deleted_at IS NULL AND t.deleted_at IS NULL
  `;
  const xingyun = xingyunOverview[0]!;
  add("星云可见任务 = 180", xingyun.total === 180, `${xingyun.total}`);
  add("星云已完成 = 89", xingyun.done === 89, `${xingyun.done}`);
  add("星云已取消 = 9", xingyun.cancelled === 9, `${xingyun.cancelled}`);
  add("星云逾期 = 5", xingyun.overdue === 5, `${xingyun.overdue}`);

  return {
    ok: checks.every((check) => check.ok),
    checks,
  };
}
