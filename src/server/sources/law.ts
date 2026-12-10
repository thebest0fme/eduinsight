import "server-only";
import { env } from "../env";
import { safeFetch, UpstreamError } from "../http";
import { cached, markErr, markOk } from "../cache";
import type { SourceState } from "@/lib/types";

/**
 * 국가법령정보 공동활용 Open API (DRF) 연계
 * 요청 형식: https://www.law.go.kr/DRF/lawSearch.do?OC={OC}&target={target}&type=JSON&query={q}
 * target: law(법령) · admrul(행정규칙) · prec(판례) · expc(법령해석례)
 * ※ 응답 필드명은 공동활용 사이트의 가이드로 실제 호출 시 재확인해야 한다.
 */
export type LawTarget = "law" | "admrul" | "prec" | "expc";
export const TARGET_LABEL: Record<LawTarget, string> = { law: "법령", admrul: "행정규칙", prec: "판례", expc: "법령해석례" };

export interface LawHit {
  target: LawTarget;
  title: string;
  kind?: string;
  agency?: string;
  promulgatedAt?: string;
  effectiveAt?: string;
  status?: string; // 현행/연혁
  caseNo?: string;
  url: string;
}

const ymd = (s?: string) => (s && /^\d{8}$/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}` : s);
const abs = (u?: string) => (u ? (u.startsWith("http") ? u : `https://www.law.go.kr${u}`) : "https://www.law.go.kr/");
const asArr = <T,>(x: T | T[] | undefined): T[] => (x == null ? [] : Array.isArray(x) ? x : [x]);

export function parseLaw(target: LawTarget, json: unknown): LawHit[] {
  const root = Object.values((json ?? {}) as Record<string, Record<string, unknown>>)[0] ?? {};
  const listKey = { law: "law", admrul: "admrul", prec: "prec", expc: "expc" }[target];
  return asArr(root[listKey] as Record<string, string>[] | Record<string, string>).map((r) => ({
    target,
    title: r["법령명한글"] ?? r["행정규칙명"] ?? r["사건명"] ?? r["안건명"] ?? "",
    kind: r["법령구분명"] ?? r["행정규칙종류"] ?? r["사건종류명"],
    agency: r["소관부처명"] ?? r["법원명"] ?? r["질의기관명"],
    promulgatedAt: ymd(r["공포일자"] ?? r["발령일자"] ?? r["선고일자"] ?? r["회신일자"]),
    effectiveAt: ymd(r["시행일자"]),
    status: r["현행연혁코드"],
    caseNo: r["사건번호"] ?? r["안건번호"],
    url: abs(r["법령상세링크"] ?? r["행정규칙상세링크"] ?? r["판례상세링크"] ?? r["법령해석례상세링크"]),
  })).filter((h) => h.title);
}

export function lawState(): SourceState {
  return env.lawOc ? "ok" : "key_required";
}

export async function searchLaw(q: string, target: LawTarget): Promise<{ state: SourceState; hits: LawHit[]; message: string }> {
  if (!env.lawOc) return { state: "key_required", hits: [], message: "LAW_API_OC가 설정되지 않아 국가법령정보 Open API를 호출하지 않습니다." };
  const u = `https://www.law.go.kr/DRF/lawSearch.do?OC=${encodeURIComponent(env.lawOc)}&target=${target}&type=JSON&display=20&query=${encodeURIComponent(q)}`;
  try {
    const hits = await cached(`law:${target}:${q}`, 6 * 3600_000, async () => parseLaw(target, JSON.parse(await safeFetch(u))));
    markOk("law");
    return { state: hits.length ? "ok" : "empty", hits, message: hits.length ? "국가법령정보 Open API 결과" : "검색 결과 없음" };
  } catch (e) {
    const err = e instanceof UpstreamError ? e : new UpstreamError("error", String(e));
    markErr("law", err.message);
    return { state: err.kind === "quota_exceeded" ? "quota_exceeded" : "error", hits: [], message: err.message };
  }
}
