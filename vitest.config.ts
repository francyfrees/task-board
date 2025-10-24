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
      }
    ],
  },
});
