import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import type { NextRequest } from "next/server";

import { appRouter } from "@/server/routers/_app";
import { createTRPCContext } from "@/server/trpc";

/**
 * Next 在进入 route handler 前会把 basePath 从 req.url 中剥掉
 * （base-server.js: removePathPrefix），所以 adapter 看到的路径始终是 /api/trpc/...
 * 这里不能再拼 BASE_PATH，否则会多截一段导致 procedure 404。
 */
const ENDPOINT = "/api/trpc";

function handler(request: NextRequest) {
  return fetchRequestHandler({
    endpoint: ENDPOINT,
    req: request,
    router: appRouter,
    createContext: (opts) => createTRPCContext(opts),
  });
}

export { handler as GET, handler as POST };
