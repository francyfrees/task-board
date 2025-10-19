import type { Metadata } from "next";

import "./styles/globals.css";
import { Providers } from "@/app/providers";

export const metadata: Metadata = {
  title: "协流 — 团队任务工作台",
  description: "在一个专注的工作台里规划、协作并完成团队工作。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
