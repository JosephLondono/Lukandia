import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Abajo taparía la navegación del celular.
  devIndicators: { position: "top-right" },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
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
