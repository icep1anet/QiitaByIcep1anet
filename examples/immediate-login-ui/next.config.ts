import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 全ページがセッション Cookie を読むので、Cache Components は使わない
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
