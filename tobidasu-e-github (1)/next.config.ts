import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

/** 開発中、同じWi-FiのスマホからPCのIPアドレスで開けるようにする。 */
const lanAddresses = Object.values(networkInterfaces())
  .flatMap((list) => list ?? [])
  .filter((entry) => entry.family === "IPv4" && !entry.internal)
  .map((entry) => entry.address);

/** 写真やCookieを扱うので、ほかのサイトへの埋め込みと、使わない権限を止める。傾きセンサーは使うので止めない。 */
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "Permissions-Policy", value: "microphone=(), geolocation=(), payment=()" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Vercelのサーバーはファイルに書けず、書こうとすると応答が止まることがあるので、最初からメモリに置く
  env: process.env.VERCEL ? { USAGE_STORE: process.env.USAGE_STORE ?? "memory" } : {},
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  allowedDevOrigins: lanAddresses,
  devIndicators: false,
};

export default nextConfig;
