import { fail, json, limited } from "@/server/api";
import { env } from "@/server/env";
import { getRun } from "@/server/db";
import { runCollect } from "@/server/sources/collections";

export const dynamic = "force-dynamic";

/** 수동 새로고침: 기관 서버 부담을 줄이기 위해 같은 출처는 5분에 한 번만 실제로 다시 수집 */
export async function POST(req: Request) {
  const tooMany = limited(req, "collect", 5);
  if (tooMany) return tooMany;
  if (env.dataMode === "demo") return fail("DATA_MODE=demo 에서는 수집하지 않습니다");
  const kind = new URL(req.url).searchParams.get("kind");
  if (kind !== "moe" && kind !== "moebiz" && kind !== "iris" && kind !== "univ") return fail("kind는 moe, moebiz, iris, univ 중 하나");
  const last = getRun(kind).lastTry;
  if (last && Date.now() - Date.parse(last) < 5 * 60_000) {
    return json({ started: false, message: `최근 ${new Date(last).toLocaleTimeString("ko-KR")}에 확인했습니다. 5분 뒤 다시 시도하세요.` });
  }
  void runCollect(kind);
  return json({ started: true, message: "공식 사이트에서 새 자료를 확인하는 중입니다." });
}
