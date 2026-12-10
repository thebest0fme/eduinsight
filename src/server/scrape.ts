import "server-only";
import { UpstreamError, assertAllowed } from "./http";

/**
 * 공개 웹페이지 수집 공통 모듈 (기획서 13-1의 5순위: 이용약관상 허용된 공개 웹페이지 수집)
 * - robots.txt를 먼저 읽고 Disallow 경로는 요청하지 않는다
 * - 기관(호스트)별 최소 1초 간격, 시간·크기 제한
 * - 로그인·CAPTCHA·접근 제한은 우회하지 않는다(로그인 페이지가 오면 실패로 처리)
 */
export const USER_AGENT = "EduInsight/0.1 (education policy info service; respects robots.txt)";
const MIN_GAP_MS = 1000;

/** robots.txt 해석: User-agent: * 그룹의 Allow/Disallow(와일드카드 *, 끝 $ 지원). 길이가 긴 규칙 우선 */
export function parseRobots(txt: string): { allow: string[]; disallow: string[] } {
  const allow: string[] = [], disallow: string[] = [];
  let inStar = false, lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === "user-agent") {
      if (!lastWasAgent) inStar = false;
      if (val === "*") inStar = true;
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!inStar || !val) continue;
    if (key === "disallow") disallow.push(val);
    if (key === "allow") allow.push(val);
  }
  return { allow, disallow };
}

const toRe = (rule: string) =>
  new RegExp("^" + rule.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$|\$$/, "$"));

export function robotsAllows(rules: { allow: string[]; disallow: string[] }, pathAndQuery: string): boolean {
  const best = (list: string[]) => Math.max(-1, ...list.filter((r) => toRe(r).test(pathAndQuery)).map((r) => r.length));
  const a = best(rules.allow), d = best(rules.disallow);
  return d < 0 || a >= d;
}

const robotsCache = new Map<string, { at: number; rules: { allow: string[]; disallow: string[] } }>();
const lastHit = new Map<string, number>();

async function rawFetchOnce(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, cache: "no-store", redirect: "follow", headers: { "User-Agent": USER_AGENT, ...(init.headers ?? {}) } });
  } finally { clearTimeout(t); }
}

/** 일시적인 연결 오류(여러 사이트에 동시에 처음 접속할 때 등)는 잠시 뒤 최대 2번 다시 시도 */
async function rawFetch(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await rawFetchOnce(url, init, timeoutMs);
    } catch (e) {
      const transient = e instanceof TypeError || (e instanceof Error && /fetch failed|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket/i.test(e.message + String((e as { cause?: unknown }).cause ?? "")));
      if (!transient || attempt >= 2) throw e;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
}

async function rules(origin: string) {
  const hit = robotsCache.get(origin);
  if (hit && Date.now() - hit.at < 24 * 3600_000) return hit.rules;
  const res = await rawFetch(`${origin}/robots.txt`, {}, 8000);
  // robots.txt가 없으면(404) 제한 없음, 서버 오류면 보수적으로 전체 금지
  const r = res.status === 404 ? { allow: [], disallow: [] } : res.ok ? parseRobots(await res.text()) : { allow: [], disallow: ["/"] };
  robotsCache.set(origin, { at: Date.now(), rules: r });
  return r;
}

async function gap(host: string) {
  const wait = (lastHit.get(host) ?? 0) + MIN_GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastHit.set(host, Date.now());
}

/** 허용 도메인 + robots.txt + 호스트별 간격을 지키는 수집용 fetch */
export async function politeFetch(url: string, init: RequestInit = {}, maxBytes = 3_000_000): Promise<string> {
  const u = assertAllowed(url);
  const r = await rules(u.origin);
  if (!robotsAllows(r, u.pathname + u.search)) throw new UpstreamError("error", `robots.txt가 허용하지 않는 경로: ${u.pathname}`);
  await gap(u.host);
  let res: Response;
  try { res = await rawFetch(url, init, 20000); }
  catch (e) { throw new UpstreamError("error", e instanceof Error ? e.message : String(e)); }
  if (res.status === 429) throw new UpstreamError("quota_exceeded", "기관 서버가 요청을 제한했습니다(429)");
  if (!res.ok) throw new UpstreamError("error", `기관 서버 응답 오류(${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > maxBytes) throw new UpstreamError("error", "응답이 너무 큽니다");
  return decodeBody(buf, res.headers.get("content-type") ?? "");
}

/** 일부 대학 누리집은 아직 EUC-KR을 쓴다: 응답 헤더나 meta charset을 보고 맞게 읽는다 */
export function decodeBody(buf: Buffer, contentType: string): string {
  const head = buf.subarray(0, 4000).toString("latin1");
  const euc = /euc-kr|ks_c_5601|cp949/i.test(contentType) || /charset\s*=\s*["']?(euc-kr|ks_c_5601|cp949)/i.test(head);
  return euc ? new TextDecoder("euc-kr").decode(buf) : buf.toString("utf8");
}

/** HTML → 텍스트 (스크립트 제거, 태그 제거, 엔티티 복원). 결과는 항상 텍스트로만 화면에 출력한다. */
export function htmlToText(html: string): string {
  return decodeEntities(
    html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|tr|h\d|dt|dd)>/gi, "\n").replace(/<(p|div|h\d|dt|dd)\b/gi, "\n$&")
      .replace(/<[^>]+>/g, " "),
  ).replace(/[ \t ]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
}

export function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&middot;/g, "·").replace(/&lsquo;|&rsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&amp;/g, "&");
}
