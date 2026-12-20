import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const nextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  outputFileTracingRoot: projectRoot,
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: frontendOrigin },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, PATCH, DELETE, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type" },
          { key: "Access-Control-Allow-Credentials", value: "true" },
          { key: "Vary", value: "Origin" }
        ]
      }
    ];
  }
};

export default nextConfig;
