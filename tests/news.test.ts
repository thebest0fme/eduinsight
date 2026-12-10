import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchNews } from "@/server/sources/news";
import { quota } from "@/server/cache";

/** 기획서 20-1 뉴스 검색 테스트 — 외부 호출은 가짜 fetch */
const KEYS = ["NEWS_PROVIDER", "NEWS_DAILY_REQUEST_LIMIT", "NAVER_API_HUB_CLIENT_ID", "NAVER_API_HUB_CLIENT_SECRET", "BIGKINDS_API_KEY", "BIGKINDS_API_ENDPOINT"];
const naverJson = { items: [{ title: "<b>평생교육</b> 기사", description: "설명", originallink: "https://news.example.kr/1", pubDate: "Mon, 30 Nov 2026 09:00:00 +0900" }] };
const bkJson = { return_object: { documents: [{ title: "빅카인즈 기사", provider: "OO일보", published_at: "2026-11-30", hilight: "발췌", provider_link_page: "https://news.example.kr/2" }] } };
const NV = { NAVER_API_HUB_CLIENT_ID: "id", NAVER_API_HUB_CLIENT_SECRET: "s" };
const BK = { BIGKINDS_API_KEY: "k", BIGKINDS_API_ENDPOINT: "https://tools.kinds.or.kr/search/news" };
const setEnv = (e: Record<string, string>) => { for (const k of KEYS) delete process.env[k]; Object.assign(process.env, e); };
const mock = (h: (u: string) => Response) => vi.stubGlobal("fetch", vi.fn(async (u: string) => h(u)));
const q = { q: "평생교육", sort: "sim" as const };

beforeEach(() => quota.reset());
afterEach(() => { vi.unstubAllGlobals(); setEnv({}); });

describe("관련 언론 기사 검색", () => {
  it("인증키 없음 → 호출 없이 검색페이지 연결", async () => {
    setEnv({}); const f = vi.fn(); vi.stubGlobal("fetch", f);
    const r = await searchNews(q);
    expect(r.state).toBe("link_only"); expect(f).not.toHaveBeenCalled();
  });
  it("일일 한도 미설정 → 호출 안 함", async () => {
    setEnv(NV); const f = vi.fn(); vi.stubGlobal("fetch", f);
    expect((await searchNews(q)).state).toBe("key_required"); expect(f).not.toHaveBeenCalled();
  });
  it("네이버만 연결", async () => {
    setEnv({ ...NV, NEWS_DAILY_REQUEST_LIMIT: "100" }); mock(() => new Response(JSON.stringify(naverJson)));
    const r = await searchNews(q); expect(r.provider).toBe("naver"); expect(r.articles[0].title).toBe("평생교육 기사");
  });
  it("빅카인즈만 연결", async () => {
    setEnv({ ...BK, NEWS_DAILY_REQUEST_LIMIT: "100" }); mock(() => new Response(JSON.stringify(bkJson)));
    expect((await searchNews(q)).provider).toBe("bigkinds");
  });
  it("둘 다 연결 → 빅카인즈 우선", async () => {
    setEnv({ ...NV, ...BK, NEWS_DAILY_REQUEST_LIMIT: "100" }); mock((u) => new Response(JSON.stringify(u.includes("kinds") ? bkJson : naverJson)));
    expect((await searchNews(q)).provider).toBe("bigkinds");
  });
  it("빅카인즈 오류 → 네이버 대체", async () => {
    setEnv({ ...NV, ...BK, NEWS_DAILY_REQUEST_LIMIT: "100" }); mock((u) => (u.includes("kinds") ? new Response("x", { status: 500 }) : new Response(JSON.stringify(naverJson))));
    expect((await searchNews(q)).provider).toBe("naver");
  });
  it("네이버 오류 → 기사 생성 없이 링크 대체", async () => {
    setEnv({ ...NV, NEWS_DAILY_REQUEST_LIMIT: "100" }); mock(() => new Response("x", { status: 503 }));
    const r = await searchNews(q); expect(r.state).toBe("error"); expect(r.articles).toEqual([]);
  });
  it("429 → 한도 초과", async () => {
    setEnv({ ...NV, NEWS_DAILY_REQUEST_LIMIT: "100" }); mock(() => new Response("x", { status: 429 }));
    expect((await searchNews(q)).state).toBe("quota_exceeded");
  });
  it("검색 결과 없음", async () => {
    setEnv({ ...NV, NEWS_DAILY_REQUEST_LIMIT: "100" }); mock(() => new Response(JSON.stringify({ items: [] })));
    expect((await searchNews(q)).state).toBe("empty");
  });
});
