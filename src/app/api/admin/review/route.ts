import { fail, json, param } from "@/server/api";
import { isAdmin } from "@/server/auth";
import { reviewHistory, saveReview } from "@/server/db";
import type { ReviewState } from "@/config/classification";

export const dynamic = "force-dynamic";

/** 공통 분류 결과의 확정·수정 — 관리자만 */
export async function POST(req: Request) {
  if (!isAdmin(req)) return fail("관리자 인증이 필요합니다", 401);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return fail("JSON 형식이 아닙니다"); }
  const s = (k: string) => (typeof b[k] === "string" ? (b[k] as string) : undefined);
  try {
    return json(saveReview({
      itemId: s("itemId") ?? "", state: s("state") as ReviewState, classOverride: s("classOverride"),
      confirmedOrg: s("confirmedOrg"), confirmedAt: s("confirmedAt"), basis: s("basis"), document: s("document"),
    }));
  } catch (e) {
    return fail(e instanceof Error ? e.message : "저장 실패");
  }
}

export function GET(req: Request) {
  if (!isAdmin(req)) return fail("관리자 인증이 필요합니다", 401);
  const id = param(new URL(req.url), "itemId", 80);
  return json({ history: id ? reviewHistory(id) : [] });
}
