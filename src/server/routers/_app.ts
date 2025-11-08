import { authRouter } from "@/server/routers/auth";
import { healthRouter } from "@/server/routers/health";
import { workspacesRouter } from "@/server/routers/workspaces";
import { projectsRouter } from "@/server/routers/projects";

import { router } from "@/server/trpc";

export const appRouter = router({
  auth: authRouter,
  health: healthRouter,
  workspaces: workspacesRouter,
  projects: projectsRouter,
});

export type AppRouter = typeof appRouter;
