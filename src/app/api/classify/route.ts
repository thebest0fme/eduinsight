import { fail, json, limited } from "@/server/api";
import { classify } from "@/lib/engine/classify";
import { getSetting } from "@/server/db";

export const dynamic = "force-dynamic";

/** 공고문 직접 분석: 이용자가 붙여 넣은 문구를 규칙 엔진으로 분류(저장하지 않음) */
export async function POST(req: Request) {
  const tooMany = limited(req, "classify", 60);
  if (tooMany) return tooMany;
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return fail("JSON 형식이 아닙니다"); }
  const s = (k: string, max = 5000) => (typeof body[k] === "string" ? (body[k] as string).slice(0, max) : "");
  const weights = getSetting<Record<string, number> | undefined>("fitWeights", undefined);
  return json(classify({
    title: s("title", 300) || "직접 입력 공고", purpose: s("purpose"), eligibility: s("eligibility"),
    exclusion: s("exclusion"), conditions: s("conditions"), amended: body.amended === true,
  }, weights));
}
