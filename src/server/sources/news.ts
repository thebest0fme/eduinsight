import "server-only";
import { env } from "../env";
import { safeFetch, UpstreamError } from "../http";
import { cached, markErr, markOk, quota } from "../cache";
import { newsLinks } from "@/lib/newsLinks";
import type { NewsArticle, NewsResult, SourceState } from "@/lib/types";

/**
 * 관련 언론 기사 검색 — 우선순위: 빅카인즈 → 네이버 뉴스 API → 공식 검색페이지 연결 (기획서 4-5)
 * 인증키나 일일 한도가 설정되지 않은 API는 호출하지 않는다. 기사 결과를 임의로 만들지 않는다.
 */
export interface NewsQuery { q: string; sort: "sim" | "date"; start?: number; from?: string; until?: string }

const stripTags = (s: string) => s.replace(/<[^>]*>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'");

export { newsLinks };

/** 네이버 검색 API 응답 → 기사. 응답 형식은 네이버 개발자센터 뉴스 검색 API 기준(NAVER API HUB 전환 시 재확인). */
export function parseNaver(json: unknown): NewsArticle[] {
  const items = (json as { items?: Record<string, string>[] })?.items ?? [];
  return items.map((it) => ({
    title: stripTags(it.title ?? ""),
    description: stripTags(it.description ?? ""),
    url: it.originallink || it.link,
    date: it.pubDate ? new Date(it.pubDate).toISOString().slice(0, 10) : undefined,
    provider: "naver" as const,
  })).filter((a) => /^https?:\/\//.test(a.url));
}

/** 빅카인즈 Open API 응답 → 기사. 필드명은 이용 승인 후 받는 공식 명세로 재확인해야 한다. */
export function parseBigkinds(json: unknown): NewsArticle[] {
  const docs = (json as { return_object?: { documents?: Record<string, string>[] } })?.return_object?.documents ?? [];
  return docs.map((d) => ({
    title: d.title ?? "",
    press: d.provider,
    date: d.published_at?.slice(0, 10),
    description: d.hilight ?? "",
    url: d.provider_link_page ?? "",
    provider: "bigkinds" as const,
  })).filter((a) => /^https?:\/\//.test(a.url));
}

async function naver(q: NewsQuery): Promise<NewsArticle[]> {
  const u = `${env.naverEndpoint}?query=${encodeURIComponent(q.q)}&display=20&start=${q.start ?? 1}&sort=${q.sort}`;
  const text = await safeFetch(u, { headers: { "X-Naver-Client-Id": env.naverId!, "X-Naver-Client-Secret": env.naverSecret! } });
  return parseNaver(JSON.parse(text));
}

async function bigkinds(q: NewsQuery): Promise<NewsArticle[]> {
  const body = {
    access_key: env.bigkindsKey,
    argument: {
      query: q.q,
      published_at: { from: q.from ?? "1990-01-01", until: q.until ?? new Date().toISOString().slice(0, 10) },
      sort: { date: "desc" }, return_from: (q.start ?? 1) - 1, return_size: 20,
      fields: ["title", "provider", "published_at", "hilight", "provider_link_page"],
    },
  };
  const text = await safeFetch(env.bigkindsEndpoint!, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return parseBigkinds(JSON.parse(text));
}

function plan(): ("bigkinds" | "naver")[] {
  const bk = !!(env.bigkindsKey && env.bigkindsEndpoint);
  const nv = !!(env.naverId && env.naverSecret);
  switch (env.newsProvider) {
    case "link_only": return [];
    case "bigkinds": return [bk && "bigkinds", nv && "naver"].filter(Boolean) as ("bigkinds" | "naver")[];
    case "naver": return [nv && "naver", bk && "bigkinds"].filter(Boolean) as ("bigkinds" | "naver")[];
    default: return [bk && "bigkinds", nv && "naver"].filter(Boolean) as ("bigkinds" | "naver")[];
  }
}

export function newsProviderState(): Record<"bigkinds" | "naver", SourceState> {
  const limit = env.newsDailyLimit;
  const st = (has: boolean, name: string, missing: SourceState): SourceState =>
    !has ? missing : limit <= 0 ? "key_required" : quota.used(name) >= limit ? "quota_exceeded" : "ok";
  return {
    bigkinds: st(!!(env.bigkindsKey && env.bigkindsEndpoint), "news:bigkinds", "approval_required"),
    naver: st(!!(env.naverId && env.naverSecret), "news:naver", "key_required"),
  };
}

export async function searchNews(q: NewsQuery): Promise<NewsResult> {
  const links = newsLinks(q.q, q.from, q.until);
  const order = plan();
  const notes: string[] = [];
  if (!order.length) {
    return { provider: "link_only", state: "link_only", articles: [], links,
      message: env.newsProvider === "link_only" ? "운영 설정이 공식 검색페이지 연결(link_only)입니다." : "빅카인즈 이용 승인과 네이버 API 인증키가 없어 공식 검색페이지로 연결합니다." };
  }
  if (env.newsDailyLimit <= 0) {
    return { provider: "link_only", state: "key_required", articles: [], links,
      message: "NEWS_DAILY_REQUEST_LIMIT(일일 호출 한도)이 설정되지 않아 비용 통제를 위해 API를 호출하지 않습니다." };
  }
  for (const p of order) {
    const name = `news:${p}`;
    if (!quota.tryTake(name, env.newsDailyLimit)) { notes.push(`${p === "naver" ? "네이버" : "빅카인즈"} 일일 한도 초과`); continue; }
    try {
      const key = `${name}:${q.q}:${q.sort}:${q.start ?? 1}:${q.from ?? ""}:${q.until ?? ""}`;
      const articles = await cached(key, 10 * 60_000, () => (p === "naver" ? naver(q) : bigkinds(q)));
      markOk(name);
      return { provider: p, state: articles.length ? "ok" : "empty", articles, links,
        message: [articles.length ? `${p === "naver" ? "네이버 뉴스 검색 API" : "빅카인즈 Open API"} 결과` : "검색 결과 없음 · 검색어를 바꿔 보세요", ...notes].join(" · ") };
    } catch (e) {
      const err = e instanceof UpstreamError ? e : new UpstreamError("error", String(e));
      markErr(name, err.message);
      notes.push(`${p === "naver" ? "네이버" : "빅카인즈"} ${err.kind === "quota_exceeded" ? "한도 초과" : "오류"}: ${err.message}`);
    }
  }
  const quotaHit = notes.some((n) => n.includes("한도"));
  return { provider: "link_only", state: quotaHit ? "quota_exceeded" : "error", articles: [], links,
    message: `${notes.join(" · ")} — 공식 검색페이지로 대체합니다.` };
}
