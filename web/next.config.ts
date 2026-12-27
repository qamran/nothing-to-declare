import path from "node:path";
import type { NextConfig } from "next";
import { policy } from "./lib/policy";

const nextConfig: NextConfig = {
  // Otherwise `npm run dev` writes an AGENTS.md into the folder.
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
    {
      // The page with the visitor's key has a stricter one, see proxy.ts.
      source: "/:path((?!smuggle$).*)",
      headers: [{ key: "Content-Security-Policy", value: policy() }],
    },
  ],
  turbopack: { root: path.resolve(__dirname) },
};

export default nextConfig;
