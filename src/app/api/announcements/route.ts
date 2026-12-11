import { fail, json, param } from "@/server/api";
import { listAnnouncements } from "@/server/sources/collections";
import { classify } from "@/lib/engine/classify";
import { getReviews, getSetting } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const src = param(new URL(req.url), "src");
  if (src !== "iris" && src !== "nrf" && src !== "moe") return fail("src는 moe, nrf, iris 중 하나");
  const r = await listAnnouncements(src);
  const weights = getSetting<Record<string, number> | undefined>("fitWeights", undefined);
  const reviews = getReviews(r.items.map((a) => a.id));
  const items = r.items.map((a) => ({
    ...a,
    analysis: classify({ title: a.title, purpose: a.purpose, eligibility: a.eligibility, exclusion: a.exclusion, conditions: a.conditions, amended: a.amended }, weights),
    review: reviews[a.id] ?? null,
  }));
  return json({ ...r, items });
}
