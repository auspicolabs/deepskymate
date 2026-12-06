import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@dss/core", "@dss/data"],
  poweredByHeader: false,
  // Do NOT set env.NEXT_PUBLIC_* here. An empty fallback would bake "" into the
  // client bundle and hide Sign in even when .env.local / Vercel env are correct.
};

export default nextConfig;
