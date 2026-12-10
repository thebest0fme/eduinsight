import "server-only";
import { env } from "../env";
import { safeFetch, UpstreamError } from "../http";
import { cached, markErr, markOk } from "../cache";
import type { SourceState } from "@/lib/types";

/**
 * KOSIS Open API 통합검색(통계표 메타데이터) 연계
 * 요청 형식: https://kosis.kr/openapi/statisticsSearch.do?method=getList&apiKey=..&searchNm=..&format=json&jsonVD=Y
 * ※ 파라미터·응답 필드는 KOSIS 공유서비스 개발가이드로 실제 호출 시 재확인해야 한다.
 * API가 돌려준 통계표만 "실제 존재가 확인된 통계표"로 표시한다.
 */
export interface StatTable {
  orgId: string;
  orgName?: string;
  tblId: string;
  tblName: string;
  statName?: string;
  period?: string;
  updatedAt?: string;
  url: string;
}

export function parseKosis(json: unknown): StatTable[] {
  const arr = Array.isArray(json) ? (json as Record<string, string>[]) : [];
  return arr.map((r) => ({
    orgId: r.ORG_ID ?? "",
    orgName: r.ORG_NM,
    tblId: r.TBL_ID ?? "",
    tblName: r.TBL_NM ?? "",
    statName: r.STAT_NM,
    period: r.STRT_PRD_DE && r.END_PRD_DE ? `${r.STRT_PRD_DE}~${r.END_PRD_DE}` : undefined,
    updatedAt: r.REC_TBL_SE ?? r.LST_CHN_DE,
    url: r.LINK_URL || `https://kosis.kr/statHtml/statHtml.do?orgId=${encodeURIComponent(r.ORG_ID ?? "")}&tblId=${encodeURIComponent(r.TBL_ID ?? "")}`,
  })).filter((t) => t.tblId && t.tblName);
}

export function kosisState(): SourceState {
  return env.kosisKey ? "ok" : "key_required";
}

export async function searchKosis(q: string): Promise<{ state: SourceState; tables: StatTable[]; message: string }> {
  if (!env.kosisKey) return { state: "key_required", tables: [], message: "KOSIS_API_KEY가 없어 통계표 존재 여부를 확인하지 않습니다. 통계표명을 추정해 표시하지 않습니다." };
  const u = `https://kosis.kr/openapi/statisticsSearch.do?method=getList&apiKey=${encodeURIComponent(env.kosisKey)}&searchNm=${encodeURIComponent(q)}&format=json&jsonVD=Y&resultCount=20&startCount=1`;
  try {
    const tables = await cached(`kosis:${q}`, 24 * 3600_000, async () => parseKosis(JSON.parse(await safeFetch(u))));
    markOk("kosis");
    return { state: tables.length ? "ok" : "empty", tables, message: tables.length ? "KOSIS Open API에서 확인된 통계표" : "검색 결과 없음" };
  } catch (e) {
    const err = e instanceof UpstreamError ? e : new UpstreamError("error", String(e));
    markErr("kosis", err.message);
    return { state: err.kind === "quota_exceeded" ? "quota_exceeded" : "error", tables: [], message: err.message };
  }
}
