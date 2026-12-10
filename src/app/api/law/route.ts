import { json, limited, param } from "@/server/api";
import { mapTopic } from "@/config/laws";
import { searchLaw, type LawTarget } from "@/server/sources/law";

export const dynamic = "force-dynamic";
const TARGETS: LawTarget[] = ["law", "admrul", "prec", "expc"];

export async function GET(req: Request) {
  const tooMany = limited(req, "law", 30);
  if (tooMany) return tooMany;
  const u = new URL(req.url);
  const q = param(u, "q", 100);
  const t = param(u, "target") as LawTarget;
  const target = TARGETS.includes(t) ? t : "law";
  // 규칙 기반 추천(항상 제공)과 공식 API 결과(키가 있을 때만)를 분리해 돌려준다
  const recommended = mapTopic(q);
  const official = q ? await searchLaw(q, target) : { state: "empty", hits: [], message: "" };
  return json({ q, target, recommended, official });
}
