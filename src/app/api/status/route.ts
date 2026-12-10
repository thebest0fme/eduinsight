import { json } from "@/server/api";
import { env } from "@/server/env";
import { listSources } from "@/server/sources/registry";

export const dynamic = "force-dynamic";

export function GET() {
  return json({ dataMode: env.dataMode, newsProvider: env.newsProvider, sources: listSources(), checkedAt: new Date().toISOString() });
}
