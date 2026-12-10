import type { Metadata, Viewport } from "next";
import Shell from "@/components/Shell";
import { SITE } from "@/config/site";
import "./globals.css";

// 공개 사이트는 검색엔진에 노출하지 않음 (주소를 아는 사람만 접속)
export const metadata: Metadata = { title: SITE.name, description: SITE.subtitle, robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/pretendard.min.css" />
      </head>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
