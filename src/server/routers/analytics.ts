import { Prisma, type PrismaClient, TaskStatus } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import {
  requireMembership,
  workspaceSlugSchema,
} from "@/server/auth/workspace-access";
import { projectKeySchema } from "@/server/routers/projects";
import { protectedProcedure, router } from "@/server/trpc";

const scopeSchema = z.object({
  workspaceSlug: workspaceSlugSchema,
  projectKey: projectKeySchema.optional(),
});
const periodSchema = scopeSchema.extend({
  days: z.number().int().min(7).max(90).default(30),
});

async function resolveScope(
  prisma: PrismaClient,
  userId: string,
  input: z.infer<typeof scopeSchema>,
) {
  const { workspace } = await requireMembership(
    prisma,
    userId,
    input.workspaceSlug,
  );
  if (!input.projectKey) {
    return { workspace, projectId: null };
  }

  const project = await prisma.project.findFirst({
    where: {
      workspaceId: workspace.id,
      key: input.projectKey,
      deletedAt: null,
    },
    select: { id: true },
  });
  if (!project) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Project not found",
    });
  }

  return { workspace, projectId: project.id };
}

function projectFilter(projectId: string | null): Prisma.Sql {
  return projectId
    ? Prisma.sql`AND p.id = ${projectId}::uuid`
    : Prisma.empty;
}

function percentage(value: number, total: number): number {
  return total === 0 ? 0 : Math.round((value / total) * 1000) / 10;
}

type OverviewRow = {
  projectCount: number;
  total: number;
  backlog: number;
  todo: number;
  inProgress: number;
  inReview: number;
  done: number;
  cancelled: number;
  overdue: number;
  unassigned: number;
  completedInPeriod: number;
};

type TrendRow = {
  date: string;
  completed: number;
};

type WorkloadRow = {
  userId: string | null;
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  role: string | null;
  total: number;
  done: number;
  inProgress: number;
  overdue: number;
};

type ProjectProgressRow = {
  id: string;
  key: string;
  name: string;
  archivedAt: Date | null;
  total: number;
  backlog: number;
  done: number;
  active: number;
  cancelled: number;
  overdue: number;
};

export const analyticsRouter = router({
  overview: protectedProcedure
    .input(periodSchema)
    .query(async ({ ctx, input }) => {
      const { workspace, projectId } = await resolveScope(
        ctx.prisma,
        ctx.user.id,
        input,
      );
      const [row] = await ctx.prisma.$queryRaw<OverviewRow[]>(Prisma.sql`
        WITH scoped_projects AS (
          SELECT p.id
          FROM projects p
          WHERE p.workspace_id = ${workspace.id}::uuid
            AND p.deleted_at IS NULL
            ${projectFilter(projectId)}
        )
        SELECT
          (SELECT COUNT(*)::int FROM scoped_projects) AS "projectCount",
          COUNT(t.id)::int AS total,
          (COUNT(t.id) FILTER (WHERE t.status = 'BACKLOG'))::int AS backlog,
          (COUNT(t.id) FILTER (WHERE t.status = 'TODO'))::int AS todo,
          (COUNT(t.id) FILTER (WHERE t.status = 'IN_PROGRESS'))::int AS "inProgress",
          (COUNT(t.id) FILTER (WHERE t.status = 'IN_REVIEW'))::int AS "inReview",
          (COUNT(t.id) FILTER (WHERE t.status = 'DONE'))::int AS done,
          (COUNT(t.id) FILTER (WHERE t.status = 'CANCELLED'))::int AS cancelled,
          (
            COUNT(t.id) FILTER (
              WHERE t.due_date < now()
                AND t.status NOT IN ('DONE', 'CANCELLED')
            )
          )::int AS overdue,
          (COUNT(t.id) FILTER (WHERE t.assignee_id IS NULL))::int AS unassigned,
          (
            COUNT(t.id) FILTER (
              WHERE t.completed_at >=
                (timezone('UTC', now())::date - ${input.days - 1}::int)
                  ::timestamp AT TIME ZONE 'UTC'
                AND t.completed_at <
                  (timezone('UTC', now())::date + 1)
                    ::timestamp AT TIME ZONE 'UTC'
            )
          )::int AS "completedInPeriod"
        FROM scoped_projects p
        LEFT JOIN tasks t
          ON t.project_id = p.id
         AND t.deleted_at IS NULL
      `);
      const overview = row ?? {
        projectCount: 0,
        total: 0,
        backlog: 0,
        todo: 0,
        inProgress: 0,
        inReview: 0,
        done: 0,
        cancelled: 0,
        overdue: 0,
        unassigned: 0,
        completedInPeriod: 0,
      };
      const actionableTotal = overview.total - overview.cancelled;

      return {
        ...overview,
        periodDays: input.days,
        completionRate: percentage(overview.done, actionableTotal),
        statusDistribution: [
          { status: TaskStatus.BACKLOG, count: overview.backlog },
          { status: TaskStatus.TODO, count: overview.todo },
          { status: TaskStatus.IN_PROGRESS, count: overview.inProgress },
          { status: TaskStatus.IN_REVIEW, count: overview.inReview },
          { status: TaskStatus.DONE, count: overview.done },
          { status: TaskStatus.CANCELLED, count: overview.cancelled },
        ],
      };
    }),

  completionTrend: protectedProcedure
    .input(periodSchema)
    .query(async ({ ctx, input }) => {
      const { workspace, projectId } = await resolveScope(
        ctx.prisma,
        ctx.user.id,
        input,
      );
      const rows = await ctx.prisma.$queryRaw<TrendRow[]>(Prisma.sql`
        WITH days AS (
          SELECT generate_series(
            timezone('UTC', now())::date - ${input.days - 1}::int,
            timezone('UTC', now())::date,
            interval '1 day'
          )::date AS day
        ),
        completed_tasks AS (
          SELECT t.completed_at
          FROM tasks t
          INNER JOIN projects p ON p.id = t.project_id
          WHERE p.workspace_id = ${workspace.id}::uuid
            AND p.deleted_at IS NULL
            AND t.deleted_at IS NULL
            AND t.completed_at IS NOT NULL
            AND t.completed_at >=
              (timezone('UTC', now())::date - ${input.days - 1}::int)
                ::timestamp AT TIME ZONE 'UTC'
            ${projectFilter(projectId)}
        )
        SELECT
          to_char(days.day, 'YYYY-MM-DD') AS date,
          COUNT(completed_tasks.completed_at)::int AS completed
        FROM days
        LEFT JOIN completed_tasks
          ON completed_tasks.completed_at >=
               days.day::timestamp AT TIME ZONE 'UTC'
         AND completed_tasks.completed_at <
               (days.day + 1)::timestamp AT TIME ZONE 'UTC'
        GROUP BY days.day
        ORDER BY days.day ASC
      `);
      let cumulative = 0;

      return {
        timezone: "UTC",
        days: rows.map((row) => {
          cumulative += row.completed;
          return { ...row, cumulative };
        }),
      };
    }),
});
