import { fail, json } from "@/server/api";
import { isAdmin } from "@/server/auth";
import { getSetting, setSetting } from "@/server/db";
import { FIELDS } from "@/config/classification";

export const dynamic = "force-dynamic";

const defaults = () => Object.fromEntries(FIELDS.map((f) => [f.name, f.weight]));

/** 사업 적합도 가중치: 조회는 누구나, 수정은 관리자만 */
export function GET() {
  return json({ fitWeights: { ...defaults(), ...getSetting<Record<string, number>>("fitWeights", {}) } });
}

export async function POST(req: Request) {
  if (!isAdmin(req)) return fail("관리자 인증이 필요합니다", 401);
  let b: { fitWeights?: Record<string, unknown> };
  try { b = await req.json(); } catch { return fail("JSON 형식이 아닙니다"); }
  const out: Record<string, number> = {};
  for (const f of FIELDS) {
    const v = Number(b.fitWeights?.[f.name]);
    out[f.name] = Number.isFinite(v) ? Math.max(0, Math.min(50, Math.round(v))) : f.weight;
  }
  setSetting("fitWeights", out);
  return json({ fitWeights: out });
}
