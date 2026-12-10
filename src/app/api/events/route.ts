import { json } from "@/server/api";
import { listUnivEvents } from "@/server/sources/collections";

export const dynamic = "force-dynamic";

export async function GET() {
  return json(await listUnivEvents());
}
