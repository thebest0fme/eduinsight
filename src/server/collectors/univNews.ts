import "server-only";
import { createHash } from "node:crypto";
import { findOrg, NEWS_FEEDS, type NewsFeed } from "@/config/univEvents";
import { classifyEvent, RULES_VERSION } from "@/lib/engine/events";
import { decodeEntities, politeFetch } from "../scrape";
import { findEventDate, titleEventDate } from "./univBoard";
import type { BoardResult, UnivEvent } from "./univEvents";

/**
 * 교육 전문 언론 RSS에서 대학·협의체 행사 보도 찾기 (게시판에 직접 접속하지 못하는 대학·부서 보완)
 * - 전체 기사 RSS(최근 약 50건)를 하루 한 번 읽는다. 기사 본문 페이지는 읽지 않고 RSS의 제목·요약·날짜만 쓴다
 * - 대학 게시판과 같은 분류 규칙(행사 형태 + 주제, 제외 규칙)을 제목에 적용하고, 요약은 행사일·기관 찾기에만 쓴다
 * - 제목(없으면 요약)에서 대학·협의체 이름을 찾지 못한 기사는 버린다
 * - 공개 여부는 요약에 근거가 없으면 "확인 필요". 화면에서 "언론 보도"로 따로 표시한다
 */
export interface RssItem { title: string; link: string; date: string; desc: string }

const text = (s: string) => decodeEntities(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const tag = (block: string, name: string) => block.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, "i"))?.[1] ?? "";

/** RSS 날짜: "2026-12-11 10:00:00" 또는 "Thu, 11 Dec 2026 10:00:00 +0900" → 한국 날짜 */
export function rssDate(s: string): string {
  const t = s.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  const ms = Date.parse(t);
  return Number.isNaN(ms) ? "" : new Date(ms + 9 * 3600_000).toISOString().slice(0, 10);
}

export function parseRss(xml: string): RssItem[] {
  return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].map((m) => ({
    title: text(tag(m[1], "title")),
    link: text(tag(m[1], "link")),
    date: rssDate(text(tag(m[1], "pubDate")) || text(tag(m[1], "dc:date"))),
    desc: text(tag(m[1], "description")),
  })).filter((x) => x.title && /^https?:\/\//.test(x.link) && x.date);
}

/** 목록에 없는 고등교육 단체 이름 (제목에서): ○○협의회, ○○학회, ○○교육원 */
const ORG_LIKE = /[가-힣A-Za-z]{2,20}(협의회|학회|교육원|진흥원|진흥재단)(?![가-힣])/;

const DAYS = 120;
const idOf = (s: string) => "EV-N-" + createHash("sha1").update(s).digest("hex").slice(0, 16);
const shiftDays = (ymd: string, n: number) => new Date(Date.parse(ymd) + n * 864e5).toISOString().slice(0, 10);

/** RSS 기사 1건 → 행사 (해당 없으면 null). 기본 주제가 없는 행사도 "내 주제어" 후보로 돌려준다 */
export function newsToEvent(it: RssItem, feed: NewsFeed): UnivEvent | null {
  // 기사 요약의 "○○대학교 교수" 같은 말은 참가 대상이 아니므로 공개 여부 판단에 쓰지 않는다(항상 "확인 필요")
  const c = classifyEvent(it.title);
  if (c.excluded || !c.types.length) return null;
  // 기관: 제목의 대학·협의체 → 제목의 다른 협의회·학회 이름 → 요약의 대학·협의체 순
  // (제목의 주체가 목록에 없는 단체인데 요약에 나온 다른 대학으로 잘못 붙지 않게)
  const named = it.title.match(ORG_LIKE)?.[0];
  const org = findOrg(it.title) ?? (named ? { name: named, region: "협의체", group: "협의체" as const } : null) ?? findOrg(it.desc);
  if (!org) return null;
  let eventDate = findEventDate(it.desc) ?? titleEventDate(it.title, it.date) ?? undefined;
  if (eventDate && eventDate < shiftDays(it.date, -30)) eventDate = undefined;
  return {
    id: idOf(it.link), univ: org.name, region: org.region, group: org.group, source: "news",
    board: feed.name, boardUrl: feed.home, title: it.title, url: it.link, postedAt: it.date, eventDate,
    types: c.types, topics: c.topics, openness: c.openness, openEvidence: c.openEvidence, closedEvidence: c.closedEvidence,
    // 요약은 짧게만 (기사 문장을 길게 옮기지 않음)
    excerpt: it.desc ? (it.desc.length > 140 ? it.desc.slice(0, 140) + "…" : it.desc) : undefined,
    detailFetched: false, rulesVersion: RULES_VERSION, collectedAt: new Date().toISOString(),
  };
}

export async function collectFeed(feed: NewsFeed): Promise<{ events: UnivEvent[]; result: BoardResult }> {
  const result: BoardResult = { univ: feed.name, region: "언론", group: "언론", kind: "news", label: "전체 기사 RSS", url: feed.home, ok: false, rows: 0, matched: 0 };
  const events: UnivEvent[] = [];
  try {
    const since = new Date(Date.now() - DAYS * 864e5).toISOString().slice(0, 10);
    const items = parseRss(await politeFetch(feed.url)).filter((x) => x.date >= since);
    result.ok = true;
    result.rows = items.length;
    for (const it of items) { const e = newsToEvent(it, feed); if (e) events.push(e); }
    result.matched = events.filter((e) => e.topics.length > 0).length;
  } catch (e) {
    result.error = e instanceof Error ? e.message : String(e);
    console.warn(`[univ] ${feed.name} RSS 수집 실패: ${result.error}`);
  }
  return { events, result };
}

export async function collectNewsEvents(feeds: NewsFeed[] = NEWS_FEEDS) {
  return Promise.all(feeds.map(collectFeed));
}
