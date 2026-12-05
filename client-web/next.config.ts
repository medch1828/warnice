import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    // There is a package-lock.json higher up (in the home folder); keep this folder as the root.
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
