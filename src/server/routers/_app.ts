import { authRouter } from "@/server/routers/auth";
import { healthRouter } from "@/server/routers/health";
import { workspacesRouter } from "@/server/routers/workspaces";
import { projectsRouter } from "@/server/routers/projects";
import { tasksRouter } from "@/server/routers/tasks";
import { notificationsRouter } from "@/server/routers/notifications";

import { router } from "@/server/trpc";

export const appRouter = router({
  auth: authRouter,
  health: healthRouter,
  workspaces: workspacesRouter,
  projects: projectsRouter,
  tasks: tasksRouter,
  notifications: notificationsRouter,
});

export type AppRouter = typeof appRouter;
