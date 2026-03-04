/**
 * 部署在子路径时，客户端发起的请求不会自动带上 basePath。
 * 值由 next.config.mjs 的 env.NEXT_PUBLIC_BASE_PATH 注入（构建期决定），
 * 并在构建/启动时完成格式校验；这里只把 "/" 统一映射为根路径 ""。
 */
const rawBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const BASE_PATH = rawBasePath === "/" ? "" : rawBasePath;

/** tRPC HTTP 入口（含 basePath）。 */
export const TRPC_URL = `${BASE_PATH}/api/trpc`;

/** SSE 实时事件入口（含 basePath）。 */
export const REALTIME_URL = `${BASE_PATH}/api/realtime`;
