import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Ey奕巳杨 · 作品档案",
    template: "%s · Ey奕巳杨",
  },
  description: "Ey奕巳杨的个人作品档案，收录文字、摄影与绘画。",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
