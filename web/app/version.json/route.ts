import { version } from "@/package.json";

// Built once per deployment, so the answer always describes this deployment.
export const dynamic = "force-static";

export function GET() {
  return Response.json({
    version,
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? "local",
  });
}
