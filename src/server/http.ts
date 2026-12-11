import "server-only";
import { redact } from "./env";
import { BOARDS, NEWS_FEEDS } from "@/config/univEvents";

/**
 * 외부 호출은 반드시 이 함수를 거친다.
 * - 허용된 공식 기관 도메인만 호출 (SSRF 방지)
 * - 시간 제한, 응답 크기 제한
 */
export const ALLOWED_HOSTS = [
  "www.law.go.kr", "law.go.kr",
  "kosis.kr",
  "apis.data.go.kr",
  "ecos.bok.or.kr",
  "openapi.naver.com",
  "tools.kinds.or.kr", "www.bigkinds.or.kr",
  // 공개 웹페이지 수집(robots.txt 허용 경로만): 교육부 보도자료 게시판, IRIS 사업공고
  "www.moe.go.kr", "www.iris.go.kr",
  // 대학 교육혁신 행사: 설정 파일(config/univEvents.ts)에 등록된 게시판의 호스트만
  ...BOARDS.map((b) => new URL(b.url).hostname),
  // 교육 전문 언론 RSS (기사 본문은 읽지 않음)
  ...NEWS_FEEDS.map((f) => new URL(f.url).hostname),
];

export class UpstreamError extends Error {
  constructor(public kind: "error" | "quota_exceeded" | "auth", message: string) {
    super(redact(message));
  }
}

export function assertAllowed(url: string): URL {
  const u = new URL(url);
  if (u.protocol !== "https:" && !(u.protocol === "http:" && u.hostname === "www.law.go.kr")) {
    throw new UpstreamError("error", `허용되지 않은 프로토콜: ${u.protocol}`);
  }
  if (!ALLOWED_HOSTS.includes(u.hostname)) throw new UpstreamError("error", `허용되지 않은 호스트: ${u.hostname}`);
  return u;
}

export async function safeFetch(url: string, init: RequestInit = {}, opts = { timeoutMs: 8000, maxBytes: 2_000_000 }): Promise<string> {
  assertAllowed(url);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), opts.timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal, redirect: "error", cache: "no-store" });
    if (res.status === 429) throw new UpstreamError("quota_exceeded", "외부 API 호출 한도 초과(429)");
    if (res.status === 401 || res.status === 403) throw new UpstreamError("auth", `인증 실패(${res.status})`);
    if (!res.ok) throw new UpstreamError("error", `외부 서비스 오류(${res.status})`);
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > opts.maxBytes) throw new UpstreamError("error", "응답이 너무 큽니다");
    const text = await res.text();
    if (text.length > opts.maxBytes) throw new UpstreamError("error", "응답이 너무 큽니다");
    return text;
  } catch (e) {
    if (e instanceof UpstreamError) throw e;
    throw new UpstreamError("error", e instanceof Error ? e.message : String(e));
  } finally {
    clearTimeout(t);
  }
}
