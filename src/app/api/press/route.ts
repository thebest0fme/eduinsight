import { json } from "@/server/api";
import { listPress } from "@/server/sources/collections";

export const dynamic = "force-dynamic";

export async function GET() {
  const r = await listPress();
  return json({ ...r, items: [...r.items].sort((a, b) => b.date.localeCompare(a.date)) });
}
