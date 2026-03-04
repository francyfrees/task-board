/** @type {import('next').NextConfig} */

/**
 * 子路径部署由 NEXT_PUBLIC_BASE_PATH 控制（构建期生效）。
 * 只接受以下规范写法，非法值直接让构建/启动失败：
 *   "" / "/"      → 部署在根路径
 *   "/task-board" → 部署在子路径（以 / 开头，不以 / 结尾）
 */
function parseBasePath(value) {
  const basePath = value ?? "";
  if (basePath === "" || basePath === "/") return "";

  const valid = /^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(basePath);
  if (!valid) {
    throw new Error(
      `NEXT_PUBLIC_BASE_PATH 格式不合法：${JSON.stringify(basePath)}。` +
        `只接受 "" 或 "/"（根路径），或 "/task-board" 这种格式（以 / 开头、不以 / 结尾）。`,
    );
  }
  return basePath;
}

const basePath = parseBasePath(process.env.NEXT_PUBLIC_BASE_PATH);

const nextConfig = {
  basePath,
  // 让客户端代码也能拿到同一个 basePath（会内联进浏览器 bundle）。
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  reactStrictMode: true,
  trailingSlash: true,
  output: "standalone",
  experimental: {
    serverComponentsExternalPackages: ["bullmq"],
  },
};

export default nextConfig;
