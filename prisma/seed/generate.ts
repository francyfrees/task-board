import { createHash, randomUUID } from "node:crypto";

import {
  EmailDeliveryStatus,
  NotificationType,
  Prisma,
  Role,
  TaskPriority,
  TaskStatus,
} from "@prisma/client";

import {
  ASPECTS,
  COMMENT_TEMPLATES,
  DEMO_EMAIL,
  DOMAIN_OBJECTS,
  GOALS,
  INVITATIONS,
  LABELS,
  MEMBERSHIPS,
  PROBLEMS,
  PROJECTS,
  RNG_SEED,
  SCENARIOS,
  USERS,
  VERBS,
  WORKSPACES,
  projectTaskCounts,
  type DomainKey,
  type ProjectSeed,
  type StatusMatrix,
} from "./catalog";
import { createRng, type Rng } from "./rng";

const DAY = 86_400_000;
const HOUR = 3_600_000;
const MINUTE = 60_000;

type UserRecord = {
  id: string;
  key: string;
  name: string;
  email: string;
  createdAt: Date;
};

type WorkspaceRecord = {
  id: string;
  slug: string;
  name: string;
  createdAt: Date;
};

type MembershipRecord = {
  user: UserRecord;
  workspaceSlug: string;
  role: Role;
  joinedAt: Date;
};

type LabelRecord = {
  id: string;
  workspaceSlug: string;
  name: string;
  color: string;
};

type ProjectRecord = {
  id: string;
  seed: ProjectSeed;
  workspaceSlug: string;
  createdAt: Date;
};

type TaskRecord = {
  id: string;
  project: ProjectRecord;
  number: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  reporterId: string | null;
  dueDate: Date | null;
  completedAt: Date | null;
  order: number;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  visible: boolean;
};

type CommentRecord = {
  id: string;
  task: TaskRecord;
  authorId: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

type NotificationDraft = {
  id: string;
  workspaceId: string;
  recipientId: string;
  actorId: string | null;
  type: NotificationType;
  title: string;
  body: string;
  data: Prisma.InputJsonObject;
  createdAt: Date;
};

export type Dataset = {
  users: Prisma.UserCreateManyInput[];
  workspaces: Prisma.WorkspaceCreateManyInput[];
  memberships: Prisma.MembershipCreateManyInput[];
  projects: Prisma.ProjectCreateManyInput[];
  counters: Prisma.ProjectTaskCounterCreateManyInput[];
  labels: Prisma.LabelCreateManyInput[];
  tasks: Prisma.TaskCreateManyInput[];
  taskLabels: Prisma.TaskLabelCreateManyInput[];
  comments: Prisma.CommentCreateManyInput[];
  invitations: Prisma.InvitationCreateManyInput[];
  preferences: Prisma.NotificationPreferenceCreateManyInput[];
  notifications: Prisma.NotificationCreateManyInput[];
};

export type DatasetSummary = Record<keyof Dataset | "visibleTasks", number>;

export function summarize(dataset: Dataset): DatasetSummary {
  const deletedProjectIds = new Set(
    dataset.projects
      .filter((project) => project.deletedAt !== null)
      .map((project) => project.id)
      .filter((id): id is string => Boolean(id)),
  );

  return {
    users: dataset.users.length,
    workspaces: dataset.workspaces.length,
    memberships: dataset.memberships.length,
    projects: dataset.projects.length,
    counters: dataset.counters.length,
    labels: dataset.labels.length,
    tasks: dataset.tasks.length,
    visibleTasks: dataset.tasks.filter(
      (task) => task.deletedAt === null && !deletedProjectIds.has(task.projectId),
    ).length,
    taskLabels: dataset.taskLabels.length,
    comments: dataset.comments.length,
    invitations: dataset.invitations.length,
    preferences: dataset.preferences.length,
    notifications: dataset.notifications.length,
  };
}

function daysAgo(now: Date, days: number, rng: Rng, hour = 10): Date {
  const date = new Date(now.getTime() - days * DAY);
  date.setHours(hour, rng.int(0, 59), rng.int(0, 59), rng.int(0, 999));
  return date;
}

function clamp(value: Date, min: Date, max: Date): Date {
  const time = Math.min(Math.max(value.getTime(), min.getTime()), max.getTime());
  return new Date(time);
}

function expandMatrix(matrix: StatusMatrix): TaskStatus[] {
  const statuses: TaskStatus[] = [];
  for (const [status, count] of Object.entries(matrix) as [TaskStatus, number][]) {
    for (let i = 0; i < count; i += 1) {
      statuses.push(status);
    }
  }
  return statuses;
}

function pickPriority(rng: Rng): TaskPriority {
  const value = rng.next();
  if (value < 0.08) return TaskPriority.URGENT;
  if (value < 0.33) return TaskPriority.HIGH;
  if (value < 0.68) return TaskPriority.MEDIUM;
  if (value < 0.88) return TaskPriority.LOW;
  return TaskPriority.NONE;
}

function makeTitle(rng: Rng, domain: DomainKey, used: Set<string>): string {
  const objects = DOMAIN_OBJECTS[domain];

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const object = rng.pick(objects);
    const pattern = rng.int(0, 5);
    let title: string;

    switch (pattern) {
      case 0:
        title = `${rng.pick(VERBS)}${object}`;
        break;
      case 1:
        title = `${rng.pick(VERBS)}${object}，${rng.pick(GOALS)}`;
        break;
      case 2:
        title = `${rng.pick(SCENARIOS)}${rng.pick(VERBS)}${object}`;
        break;
      case 3:
        title = `${object}：${rng.pick(GOALS)}`;
        break;
      case 4:
        title = `补齐${object}的${rng.pick(ASPECTS)}`;
        break;
      default:
        title = `修复${object}在${rng.pick(SCENARIOS)}下的${rng.pick(PROBLEMS)}`;
        break;
    }

    if (!used.has(title)) {
      used.add(title);
      return title;
    }
  }

  const base = `${rng.pick(VERBS)}${rng.pick(objects)}`;
  let suffix = 2;
  while (used.has(`${base}（${suffix}）`)) suffix += 1;
  const title = `${base}（${suffix}）`;
  used.add(title);
  return title;
}

function makeDescription(rng: Rng, domain: DomainKey): string {
  const object = rng.pick(DOMAIN_OBJECTS[domain]);
  const backgrounds = [
    `目前${object}的${rng.pick(ASPECTS)}还依赖人工处理，${rng.pick(SCENARIOS)}容易${rng.pick(PROBLEMS)}。`,
    `近期反馈集中在${object}，${rng.pick(SCENARIOS)}的体验不稳定。`,
    `${object}已经运行了一段时间，现有实现的维护成本偏高。`,
  ];
  const goals = [
    `本次希望在不影响现有流程的前提下，${rng.pick(GOALS)}。`,
    `计划先补齐${rng.pick(ASPECTS)}，再逐步收敛到统一实现。`,
    `目标是把${rng.pick(ASPECTS)}补齐，同时保留现有行为。`,
  ];
  const acceptance = [
    `验收标准：核心路径有自动化用例覆盖，灰度期间观察${rng.pick(GOALS)}。`,
    `验收时重点看${rng.pick(ASPECTS)}和异常分支，确认回滚方案可用。`,
    `上线前需要完成回归，并补齐监控与错误码映射。`,
  ];

  return `${rng.pick(backgrounds)}${rng.pick(goals)}${rng.pick(acceptance)}`;
}

function makeComment(rng: Rng, used: Set<string>): string {
  const intents = ["progress", "progress", "review", "review", "test", "clarify", "blocker", "done"];
  const intent = rng.pick(intents);
  const pool = COMMENT_TEMPLATES[intent]!;

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const body = rng.pick(pool);
    if (!used.has(body)) {
      used.add(body);
      return body;
    }
  }

  const body = `${rng.pick(pool)}（补充：${rng.pick(ASPECTS)}已确认。）`;
  used.add(body);
  return body;
}

function completedRecently(now: Date, createdAt: Date, rng: Rng): Date {
  const recent = rng.chance(0.62);
  const daysBack = recent ? rng.int(0, 29) : rng.int(31, 90);
  const utcDayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  let candidate = new Date(
    utcDayStart - daysBack * DAY + rng.int(8, 20) * HOUR + rng.int(0, 59) * MINUTE,
  );

  if (candidate.getTime() <= createdAt.getTime()) {
    candidate = new Date(createdAt.getTime() + rng.int(2, 48) * HOUR);
  }
  if (candidate.getTime() > now.getTime()) {
    candidate = new Date(now.getTime() - rng.int(1, 120) * MINUTE);
  }
  if (candidate.getTime() <= createdAt.getTime()) {
    candidate = new Date(createdAt.getTime() + MINUTE);
  }

  return candidate;
}

function makeUpdatedAt(
  now: Date,
  createdAt: Date,
  completedAt: Date | null,
  rng: Rng,
): Date {
  const span = Math.max(HOUR, Math.min(now.getTime() - createdAt.getTime(), 21 * DAY));
  let candidate = new Date(createdAt.getTime() + Math.floor(rng.next() * span));

  if (completedAt && candidate.getTime() < completedAt.getTime()) {
    candidate = new Date(completedAt.getTime() + rng.int(0, 48) * HOUR);
  }
  if (candidate.getTime() > now.getTime()) {
    candidate = new Date(now.getTime() - rng.int(1, 60) * MINUTE);
  }
  if (candidate.getTime() < createdAt.getTime()) {
    candidate = new Date(createdAt.getTime());
  }

  return candidate;
}

export function buildDataset(input: { now: Date; passwordHash: string }): Dataset {
  const { now, passwordHash } = input;
  const rng = createRng(RNG_SEED);

  // -------------------------------------------------------------------------
  // 用户 / 工作区 / 成员关系
  // -------------------------------------------------------------------------
  const userRecords: UserRecord[] = USERS.map((user) => {
    const createdAt = daysAgo(now, user.createdDaysAgo, rng, 9);
    return {
      id: randomUUID(),
      key: user.key,
      name: user.name,
      email: user.email,
      createdAt,
    };
  });
  const userByKey = new Map(userRecords.map((user) => [user.key, user]));
  const userByEmail = new Map(userRecords.map((user) => [user.email, user]));
  const demoUser = userByKey.get("demo")!;

  const workspaceRecords: WorkspaceRecord[] = WORKSPACES.map((workspace) => ({
    id: randomUUID(),
    slug: workspace.slug,
    name: workspace.name,
    createdAt: daysAgo(now, workspace.createdDaysAgo, rng, 9),
  }));
  const workspaceBySlug = new Map(workspaceRecords.map((workspace) => [workspace.slug, workspace]));

  const membershipRecords: MembershipRecord[] = MEMBERSHIPS.map((membership) => {
    const user = userByKey.get(membership.userKey)!;
    const workspace = workspaceBySlug.get(membership.workspaceSlug)!;
    const joinedAt = clamp(
      daysAgo(now, membership.joinedDaysAgo, rng, 10),
      new Date(Math.max(user.createdAt.getTime(), workspace.createdAt.getTime()) + HOUR),
      now,
    );
    return {
      user,
      workspaceSlug: membership.workspaceSlug,
      role: membership.role,
      joinedAt,
    };
  });

  const membersByWorkspace = new Map<string, MembershipRecord[]>();
  for (const membership of membershipRecords) {
    const list = membersByWorkspace.get(membership.workspaceSlug) ?? [];
    list.push(membership);
    membersByWorkspace.set(membership.workspaceSlug, list);
  }

  const userRows: Prisma.UserCreateManyInput[] = userRecords.map((user) => ({
    id: user.id,
    email: user.email,
    name: user.name,
    passwordHash,
    avatarUrl: null,
    createdAt: user.createdAt,
    updatedAt: clamp(new Date(user.createdAt.getTime() + rng.int(0, 30) * DAY), user.createdAt, now),
  }));

  const workspaceRows: Prisma.WorkspaceCreateManyInput[] = workspaceRecords.map((workspace) => ({
    id: workspace.id,
    slug: workspace.slug,
    name: workspace.name,
    avatarUrl: null,
    createdAt: workspace.createdAt,
    updatedAt: clamp(
      new Date(workspace.createdAt.getTime() + rng.int(0, 20) * DAY),
      workspace.createdAt,
      now,
    ),
  }));

  const membershipRows: Prisma.MembershipCreateManyInput[] = membershipRecords.map((membership) => ({
    id: randomUUID(),
    userId: membership.user.id,
    workspaceId: workspaceBySlug.get(membership.workspaceSlug)!.id,
    role: membership.role,
    joinedAt: membership.joinedAt,
  }));

  // -------------------------------------------------------------------------
  // 项目 / 标签
  // -------------------------------------------------------------------------
  const projectRecords: ProjectRecord[] = PROJECTS.map((project) => {
    const workspace = workspaceBySlug.get(project.workspaceSlug)!;
    const createdAt = daysAgo(now, project.createdDaysAgo, rng, 10);
    return {
      id: randomUUID(),
      seed: project,
      workspaceSlug: project.workspaceSlug,
      createdAt: clamp(createdAt, new Date(workspace.createdAt.getTime() + HOUR), now),
    };
  });
  const projectRows: Prisma.ProjectCreateManyInput[] = projectRecords.map((project) => {
    const deletedAt =
      project.seed.deletedDaysAgo === undefined
        ? null
        : daysAgo(now, project.seed.deletedDaysAgo, rng, 16);
    return {
      id: project.id,
      workspaceId: workspaceBySlug.get(project.workspaceSlug)!.id,
      key: project.seed.key,
      name: project.seed.name,
      description: project.seed.description,
      icon: project.seed.icon,
      archivedAt: null,
      deletedAt,
      createdAt: project.createdAt,
      updatedAt: clamp(
        new Date(project.createdAt.getTime() + rng.int(1, 60) * DAY),
        project.createdAt,
        now,
      ),
    };
  });

  const labelRecords: LabelRecord[] = LABELS.map((label) => ({
    id: randomUUID(),
    workspaceSlug: label.workspaceSlug,
    name: label.name,
    color: label.color,
  }));
  const labelsByWorkspace = new Map<string, LabelRecord[]>();
  for (const label of labelRecords) {
    const list = labelsByWorkspace.get(label.workspaceSlug) ?? [];
    list.push(label);
    labelsByWorkspace.set(label.workspaceSlug, list);
  }

  const labelRows: Prisma.LabelCreateManyInput[] = labelRecords.map((label) => ({
    id: label.id,
    workspaceId: workspaceBySlug.get(label.workspaceSlug)!.id,
    name: label.name,
    color: label.color,
  }));

  // -------------------------------------------------------------------------
  // 任务
  // -------------------------------------------------------------------------
  const allTasks: TaskRecord[] = [];
  const deletedStatusPool: TaskStatus[] = [
    TaskStatus.BACKLOG,
    TaskStatus.TODO,
    TaskStatus.IN_PROGRESS,
    TaskStatus.IN_REVIEW,
    TaskStatus.DONE,
    TaskStatus.DONE,
    TaskStatus.CANCELLED,
  ];

  for (const project of projectRecords) {
    const counts = projectTaskCounts(project.seed);
    const members = membersByWorkspace.get(project.workspaceSlug) ?? [];
    const eligible = members.filter((member) => member.role !== Role.VIEWER);
    const leaders = members.filter(
      (member) => member.role === Role.OWNER || member.role === Role.ADMIN,
    );
    const weightedAssigneePool: UserRecord[] = [];
    for (const member of eligible) {
      const weight =
        member.user.key === "demo" ? 3 : member.role === Role.ADMIN ? 2 : 1;
      for (let i = 0; i < weight; i += 1) {
        weightedAssigneePool.push(member.user);
      }
    }

    const specs: { status: TaskStatus; kind: "visible" | "deleted" | "hidden" }[] = [];
    for (const status of expandMatrix(project.seed.statusMatrix)) {
      specs.push({ status, kind: "visible" });
    }
    for (let i = 0; i < counts.deleted; i += 1) {
      specs.push({ status: rng.pick(deletedStatusPool), kind: "deleted" });
    }
    if (counts.hidden > 0) {
      const hiddenMatrix = project.seed.hiddenStatusMatrix;
      const hiddenStatuses = hiddenMatrix
        ? expandMatrix(hiddenMatrix)
        : Array.from({ length: counts.hidden }, () => rng.pick(deletedStatusPool));
      for (const status of hiddenStatuses) {
        specs.push({ status, kind: "hidden" });
      }
    }

    const usedTitles = new Set<string>();
    const earliest = new Date(project.createdAt.getTime() + DAY);
    const latest = new Date(now.getTime() - 6 * HOUR);
    const fallbackEarliest = earliest.getTime() < latest.getTime() ? earliest : new Date(now.getTime() - DAY);
    const recentWindow = new Date(Math.max(fallbackEarliest.getTime(), now.getTime() - 45 * DAY));

    const projectTasks: TaskRecord[] = specs.map((spec) => {
      const createdAt = rng.chance(0.6)
        ? rng.dateBetween(recentWindow, latest)
        : rng.dateBetween(fallbackEarliest, latest);
      const assignee =
        weightedAssigneePool.length > 0 ? rng.pick(weightedAssigneePool) : null;
      const reporter =
        leaders.length > 0 ? rng.pick(leaders).user : demoUser;
      const completedAt =
        spec.status === TaskStatus.DONE ? completedRecently(now, createdAt, rng) : null;
      const dueDate =
        spec.status === TaskStatus.DONE || spec.status === TaskStatus.CANCELLED
          ? null
          : rng.chance(0.65)
            ? (() => {
                const due = new Date(now.getTime() + rng.int(3, 45) * DAY);
                due.setHours(12, 0, 0, 0);
                return due;
              })()
            : null;
      const updatedAt = makeUpdatedAt(now, createdAt, completedAt, rng);
      const deletedAt =
        spec.kind === "deleted"
          ? rng.dateBetween(
              new Date(Math.max(createdAt.getTime() + HOUR, now.getTime() - 20 * DAY)),
              new Date(now.getTime() - HOUR),
            )
          : null;

      return {
        id: randomUUID(),
        project,
        number: 0,
        title: makeTitle(rng, project.seed.domain, usedTitles),
        description: rng.chance(spec.kind === "visible" ? 0.8 : 0.6)
          ? makeDescription(rng, project.seed.domain)
          : null,
        status: spec.status,
        priority: pickPriority(rng),
        assigneeId: assignee?.id ?? null,
        reporterId: reporter.id,
        dueDate,
        completedAt,
        order: 0,
        version: 1,
        createdAt,
        updatedAt,
        deletedAt,
        visible: spec.kind === "visible",
      };
    });

    projectTasks.sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
    );
    projectTasks.forEach((task, index) => {
      task.number = index + 1;
    });

    const byStatus = new Map<TaskStatus, TaskRecord[]>();
    for (const task of projectTasks) {
      const list = byStatus.get(task.status) ?? [];
      list.push(task);
      byStatus.set(task.status, list);
    }
    for (const list of byStatus.values()) {
      list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      list.forEach((task, index) => {
        task.order = (index + 1) * 1000;
      });
    }

    allTasks.push(...projectTasks);
  }

  const visibleTasks = allTasks.filter((task) => task.visible);

  // 确保每个可分配成员至少有一条可见任务。
  const assigneeCounts = new Map<string, number>();
  for (const task of visibleTasks) {
    if (task.assigneeId) {
      assigneeCounts.set(task.assigneeId, (assigneeCounts.get(task.assigneeId) ?? 0) + 1);
    }
  }
  for (const [workspaceSlug, members] of membersByWorkspace) {
    for (const member of members.filter((item) => item.role !== Role.VIEWER)) {
      const current = assigneeCounts.get(member.user.id) ?? 0;
      if (current > 0) continue;
      const donor = visibleTasks.find(
        (task) =>
          task.project.workspaceSlug === workspaceSlug &&
          task.assigneeId !== null &&
          (assigneeCounts.get(task.assigneeId) ?? 0) > 2,
      );
      if (!donor || !donor.assigneeId) continue;
      assigneeCounts.set(donor.assigneeId, (assigneeCounts.get(donor.assigneeId) ?? 1) - 1);
      donor.assigneeId = member.user.id;
      assigneeCounts.set(member.user.id, 1);
    }
  }

  // 固定 9 条未分配任务。
  const unassignCandidates = [...visibleTasks].sort(
    (a, b) =>
      (assigneeCounts.get(b.assigneeId ?? "") ?? 0) -
      (assigneeCounts.get(a.assigneeId ?? "") ?? 0),
  );
  let unassignedCount = 0;
  for (const task of unassignCandidates) {
    if (unassignedCount >= 9) break;
    if (!task.assigneeId) continue;
    const count = assigneeCounts.get(task.assigneeId) ?? 0;
    if (count <= 1) continue;
    assigneeCounts.set(task.assigneeId, count - 1);
    task.assigneeId = null;
    unassignedCount += 1;
  }

  // 固定 7 条逾期任务：星云 5 条、轨道 2 条。
  const openVisible = visibleTasks.filter(
    (task) => task.status !== TaskStatus.DONE && task.status !== TaskStatus.CANCELLED,
  );
  const overdueTargets = [
    ...rng.shuffle(openVisible.filter((task) => task.project.workspaceSlug === "xingyun-tech")).slice(0, 5),
    ...rng.shuffle(openVisible.filter((task) => task.project.workspaceSlug === "orbit-studio")).slice(0, 2),
  ];
  for (const task of overdueTargets) {
    const due = new Date(now.getTime() - rng.int(1, 20) * DAY);
    due.setHours(12, 0, 0, 0);
    task.dueDate = due;
  }

  const taskRows: Prisma.TaskCreateManyInput[] = allTasks.map((task) => ({
    id: task.id,
    projectId: task.project.id,
    number: task.number,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    assigneeId: task.assigneeId,
    reporterId: task.reporterId,
    dueDate: task.dueDate,
    completedAt: task.completedAt,
    order: task.order,
    version: task.version,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    deletedAt: task.deletedAt,
  }));

  const counterRows: Prisma.ProjectTaskCounterCreateManyInput[] = projectRecords.map(
    (project) => ({
      projectId: project.id,
      nextNumber: projectTaskCounts(project.seed).total + 1,
    }),
  );

  // -------------------------------------------------------------------------
  // 任务标签
  // -------------------------------------------------------------------------
  const taskLabelRows: Prisma.TaskLabelCreateManyInput[] = [];
  for (const task of visibleTasks) {
    const labels = labelsByWorkspace.get(task.project.workspaceSlug) ?? [];
    const count = rng.int(0, Math.min(3, labels.length));
    for (const label of rng.shuffle(labels).slice(0, count)) {
      taskLabelRows.push({ taskId: task.id, labelId: label.id });
    }
  }

  // -------------------------------------------------------------------------
  // 评论
  // -------------------------------------------------------------------------
  const commentRecords: CommentRecord[] = [];
  const commentTargets = rng.shuffle(visibleTasks).slice(0, Math.min(140, visibleTasks.length));

  for (const task of commentTargets) {
    const members = (membersByWorkspace.get(task.project.workspaceSlug) ?? []).filter(
      (member) => member.role !== Role.VIEWER,
    );
    if (members.length === 0) continue;
    const desired = rng.int(3, 5);
    const usedBodies = new Set<string>();
    const start = new Date(task.createdAt.getTime() + 30 * MINUTE);
    const completionBound = task.completedAt
      ? new Date(task.completedAt.getTime() + DAY)
      : new Date(now.getTime());
    const end = new Date(Math.min(now.getTime() - 5 * MINUTE, completionBound.getTime()));
    const safeStart = start.getTime() < end.getTime() ? start : new Date(now.getTime() - 2 * HOUR);
    const safeEnd = start.getTime() < end.getTime() ? end : new Date(now.getTime() - 5 * MINUTE);

    const generated: CommentRecord[] = [];
    for (let i = 0; i < desired; i += 1) {
      const author = rng.pick(members);
      const createdAt = rng.dateBetween(safeStart, safeEnd);
      generated.push({
        id: randomUUID(),
        task,
        authorId: author.user.id,
        body: makeComment(rng, usedBodies),
        createdAt,
        updatedAt: clamp(new Date(createdAt.getTime() + rng.int(0, 12) * HOUR), createdAt, now),
        deletedAt: null,
      });
    }

    generated.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    if (
      task.assigneeId &&
      generated.every((comment) => comment.authorId === task.assigneeId)
    ) {
      const other = members.find((member) => member.user.id !== task.assigneeId);
      if (other) {
        generated[generated.length - 1]!.authorId = other.user.id;
      }
    }

    const lastCommentAt = generated[generated.length - 1]?.createdAt;
    if (lastCommentAt) {
      const bumped = new Date(Math.min(now.getTime(), lastCommentAt.getTime() + MINUTE));
      if (bumped.getTime() > task.updatedAt.getTime()) {
        task.updatedAt = bumped;
      }
      task.version = Math.min(5, task.version + 1 + Math.floor(generated.length / 2));
    }

    commentRecords.push(...generated);
  }

  const deletedCommentTargets = rng.shuffle(commentRecords).slice(0, 4);
  for (const comment of deletedCommentTargets) {
    const earliest = new Date(comment.createdAt.getTime() + HOUR);
    const latest = new Date(now.getTime() - HOUR);
    comment.deletedAt =
      earliest.getTime() < latest.getTime()
        ? rng.dateBetween(earliest, latest)
        : new Date(now.getTime());
  }

  const commentRows: Prisma.CommentCreateManyInput[] = commentRecords.map((comment) => ({
    id: comment.id,
    taskId: comment.task.id,
    authorId: comment.authorId,
    body: comment.body,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
    deletedAt: comment.deletedAt,
  }));

  // -------------------------------------------------------------------------
  // 通知
  // -------------------------------------------------------------------------
  const notificationDrafts: NotificationDraft[] = [];
  const unreadQuota = new Map<string, number>();

  function buildWorkspaceNotifications(
    workspaceSlug: string,
    unreadCount: number,
    assignedCount: number,
    commentedCount: number,
    statusCount: number,
  ): void {
    const workspace = workspaceBySlug.get(workspaceSlug)!;
    unreadQuota.set(workspace.id, unreadCount);
    const members = (membersByWorkspace.get(workspaceSlug) ?? []).filter(
      (member) => member.role !== Role.VIEWER,
    );
    const workspaceTasks = visibleTasks.filter(
      (task) => task.project.workspaceSlug === workspaceSlug,
    );
    const demoAssigned = workspaceTasks.filter(
      (task) => task.assigneeId === demoUser.id && task.reporterId !== null,
    );
    const workspaceComments = commentRecords.filter(
      (comment) =>
        comment.task.project.workspaceSlug === workspaceSlug && comment.deletedAt === null,
    );

    const pickActor = (excludeId: string): UserRecord => {
      const candidates = members.filter((member) => member.user.id !== excludeId);
      if (candidates.length === 0) {
        return members[0]?.user ?? demoUser;
      }
      return rng.pick(candidates).user;
    };

    const drafts: NotificationDraft[] = [];

    for (const task of rng.shuffle(demoAssigned).slice(0, assignedCount)) {
      const start = new Date(Math.max(task.createdAt.getTime(), now.getTime() - 30 * DAY));
      const end = new Date(now.getTime() - 10 * MINUTE);
      const actor = pickActor(demoUser.id);
      drafts.push({
        id: randomUUID(),
        workspaceId: workspace.id,
        recipientId: demoUser.id,
        actorId: actor.id,
        type: NotificationType.TASK_ASSIGNED,
        title: `You were assigned ${task.project.seed.key}-${task.number}`,
        body: task.title,
        data: {
          taskId: task.id,
          taskNumber: task.number,
          projectKey: task.project.seed.key,
        },
        createdAt: rng.dateBetween(start, end),
      });
    }

    for (const comment of rng.shuffle(workspaceComments).slice(0, commentedCount)) {
      const start = new Date(Math.max(comment.createdAt.getTime(), now.getTime() - 30 * DAY));
      const end = new Date(now.getTime() - 5 * MINUTE);
      const actor =
        comment.authorId === demoUser.id ? pickActor(demoUser.id) : null;
      const actorId = actor?.id ?? comment.authorId;
      drafts.push({
        id: randomUUID(),
        workspaceId: workspace.id,
        recipientId: demoUser.id,
        actorId,
        type: NotificationType.TASK_COMMENTED,
        title: `New comment on ${comment.task.project.seed.key}-${comment.task.number}`,
        body: comment.body,
        data: {
          taskId: comment.task.id,
          taskNumber: comment.task.number,
          projectKey: comment.task.project.seed.key,
          commentId: comment.id,
        },
        createdAt: rng.dateBetween(start, end),
      });
    }

    const statusCandidates = rng
      .shuffle(demoAssigned.filter((task) => task.status !== TaskStatus.BACKLOG))
      .slice(0, statusCount);
    for (const task of statusCandidates) {
      const start = new Date(Math.max(task.createdAt.getTime(), now.getTime() - 30 * DAY));
      const end = new Date(now.getTime() - 15 * MINUTE);
      const actor = pickActor(demoUser.id);
      const previousStatus =
        task.status === TaskStatus.DONE
          ? TaskStatus.IN_REVIEW
          : task.status === TaskStatus.IN_REVIEW
            ? TaskStatus.IN_PROGRESS
            : TaskStatus.TODO;
      drafts.push({
        id: randomUUID(),
        workspaceId: workspace.id,
        recipientId: demoUser.id,
        actorId: actor.id,
        type: NotificationType.TASK_STATUS_CHANGED,
        title: `${task.project.seed.key}-${task.number} moved to ${task.status}`,
        body: task.title,
        data: {
          taskId: task.id,
          taskNumber: task.number,
          projectKey: task.project.seed.key,
          previousStatus,
          status: task.status,
        },
        createdAt: rng.dateBetween(start, end),
      });
    }

    drafts.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    notificationDrafts.push(...drafts);
  }

  buildWorkspaceNotifications("xingyun-tech", 6, 10, 8, 6);
  buildWorkspaceNotifications("orbit-studio", 2, 3, 3, 2);

  // 统一按工作区分配未读，再生成 readAt / 邮件状态。
  const notificationsByWorkspace = new Map<string, NotificationDraft[]>();
  for (const draft of notificationDrafts) {
    const list = notificationsByWorkspace.get(draft.workspaceId) ?? [];
    list.push(draft);
    notificationsByWorkspace.set(draft.workspaceId, list);
  }
  const notificationRows: Prisma.NotificationCreateManyInput[] = [];
  let sentCount = 0;
  let failedUsed = false;
  for (const [workspaceId, drafts] of notificationsByWorkspace) {
    drafts.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const unread = unreadQuota.get(workspaceId) ?? 0;
    drafts.forEach((draft, index) => {
      const isUnread = index < unread;
      const readAt = isUnread
        ? null
        : clamp(
            new Date(draft.createdAt.getTime() + rng.int(1, 48) * HOUR),
            draft.createdAt,
            now,
          );

      let emailStatus: EmailDeliveryStatus = EmailDeliveryStatus.SKIPPED;
      let emailSentAt: Date | null = null;
      let emailError: string | null = null;

      if (!failedUsed && index === 1) {
        emailStatus = EmailDeliveryStatus.FAILED;
        emailError = "SMTP 550 mailbox unavailable";
        failedUsed = true;
      } else if (sentCount < 3 && index % 3 === 0) {
        emailStatus = EmailDeliveryStatus.SENT;
        emailSentAt = clamp(
          new Date(draft.createdAt.getTime() + 5 * MINUTE),
          draft.createdAt,
          now,
        );
        sentCount += 1;
      }

      notificationRows.push({
        id: draft.id,
        workspaceId: draft.workspaceId,
        recipientId: draft.recipientId,
        actorId: draft.actorId,
        type: draft.type,
        title: draft.title,
        body: draft.body,
        data: draft.data,
        visibleInApp: true,
        readAt,
        emailStatus,
        emailQueuedAt: emailStatus === EmailDeliveryStatus.SKIPPED ? null : draft.createdAt,
        emailSentAt,
        emailError,
        createdAt: draft.createdAt,
      });
    });
  }

  // -------------------------------------------------------------------------
  // 通知偏好 / 邀请
  // -------------------------------------------------------------------------
  const preferenceRows: Prisma.NotificationPreferenceCreateManyInput[] =
    membershipRecords.map((membership) => {
      const workspace = workspaceBySlug.get(membership.workspaceSlug)!;
      const isDemoMain =
        membership.user.id === demoUser.id && membership.workspaceSlug === "xingyun-tech";
      const isViewer = membership.role === Role.VIEWER;
      return {
        userId: membership.user.id,
        workspaceId: workspace.id,
        inAppEnabled: true,
        emailEnabled: !isViewer,
        taskAssigned: true,
        taskCommented: true,
        taskStatusChanged: isDemoMain || membership.role === Role.ADMIN,
        updatedAt: daysAgo(now, rng.int(1, 45), rng, 11),
      };
    });

  const invitationRows: Prisma.InvitationCreateManyInput[] = INVITATIONS.map((invitation) => {
    const workspace = workspaceBySlug.get(invitation.workspaceSlug)!;
    const inviter = userByEmail.get(invitation.invitedByEmail)!;
    const token = createHash("sha256")
      .update(`${invitation.email}:${invitation.workspaceSlug}:invite`)
      .digest("hex");
    return {
      id: randomUUID(),
      workspaceId: workspace.id,
      email: invitation.email,
      role: invitation.role,
      token,
      invitedById: inviter.id,
      expiresAt: new Date(now.getTime() + invitation.expiresInDays * DAY),
      acceptedAt:
        invitation.acceptedDaysAgo === null
          ? null
          : new Date(now.getTime() - invitation.acceptedDaysAgo * DAY),
    };
  });

  return {
    users: userRows,
    workspaces: workspaceRows,
    memberships: membershipRows,
    projects: projectRows,
    counters: counterRows,
    labels: labelRows,
    tasks: taskRows,
    taskLabels: taskLabelRows,
    comments: commentRows,
    invitations: invitationRows,
    preferences: preferenceRows,
    notifications: notificationRows,
  };
}
