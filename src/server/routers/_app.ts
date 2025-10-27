import { authRouter } from "@/server/routers/auth";
import { healthRouter } from "@/server/routers/health";

import { router } from "@/server/trpc";

export const appRouter = router({
  auth: authRouter,
  health: healthRouter,
});

export type AppRouter = typeof appRouter;
