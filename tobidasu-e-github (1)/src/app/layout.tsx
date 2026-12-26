import "@fontsource/yusei-magic/400.css";
import "@fontsource/zen-maru-gothic/500.css";
import "@fontsource/zen-maru-gothic/700.css";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

const TITLE = "ぼくのとびだす絵";
const DESCRIPTION = "かいた絵をスマホでとると、とびだして おどりだすよ。";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  appleWebApp: { title: "とびだす絵" },
  // 画像は、同じフォルダの opengraph-image.jpg が使われる
  openGraph: { type: "website", locale: "ja_JP", siteName: TITLE, title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0c2a33",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>
        {children}
        {/* 集計の受け口はVercelにしかないので、ほかの場所では読み込まない */}
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
