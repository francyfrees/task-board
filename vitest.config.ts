import path from "node:path";
import { defineConfig } from "vitest/config";

// 子 project 不继承根级 resolve 配置，alias 在每个 project 里声明一次。
const alias = { "@": path.resolve(__dirname, "src") };

export default defineConfig({
  test: {
    fileParallelism: false,
    coverage: {
      provider: "v8",
      include: ["src/server/**"],
      exclude: [
        "src/server/routers/_app.ts",
        "src/server/notifications/mail-worker.ts",
      ],
      reporter: ["text", "html"],
    },
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts"],
          environment: "node",
          setupFiles: ["tests/unit/setup-env.ts"],
        },
      },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          environment: "node",
          setupFiles: ["tests/integration/setup-env.ts"],
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
});
