import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@dss/core", "@dss/data"],
  poweredByHeader: false,
  // Force public Supabase values into the client bundle when the Next process boots.
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  },
};

export default nextConfig;
