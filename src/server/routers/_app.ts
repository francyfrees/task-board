import { authRouter } from "@/server/routers/auth";
import { healthRouter } from "@/server/routers/health";
import { workspacesRouter } from "@/server/routers/workspaces";

import { router } from "@/server/trpc";

export const appRouter = router({
  auth: authRouter,
  health: healthRouter,
  workspaces: workspacesRouter,
});

export type AppRouter = typeof appRouter;
