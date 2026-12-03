import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",

  typescript: {
    ignoreBuildErrors: false,
  },

  reactStrictMode: true,

  allowedDevOrigins: ["*.space-z.ai", "127.0.0.1", "localhost"],

  // Cap the Turbopack dev compiler's memory (MB) and persist the dev compile
  // cache to disk — the 4 GB sandbox OOM-killed the dev server on large
  // per-view chunk compiles, and every restart recompiled ~120s without the
  // persistent cache. 1600MB (tuned from 2200): the box also carries the
  // 193MB SQLite DB, the brain route's 200+ module graph and the app's own
  // polling, so the compiler gets a smaller, fixed slice.
  experimental: {
    turbopackMemoryLimit: 1600,
    turbopackFileSystemCacheForDev: true,
  },
};

export default nextConfig;
