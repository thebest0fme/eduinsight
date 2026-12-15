import { decodeEntities, htmlToText } from "../scrape";

/**
 * 대학 게시판 범용 파서
 * 학교마다 게시판 프로그램이 달라도 대부분 "한 줄(표의 행 또는 목록 항목) = 제목 링크 + 게시일" 구조다.
 * 이 공통 구조를 찾아 제목·링크·날짜를 뽑는다. 특정 학교 전용 코드를 두지 않는다.
 */
export interface BoardRow { title: string; url: string; date: string; hasDetail: boolean }

const DATE = /(20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/;
const DATE_G = /(20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/g;
const SHORT_DATE = /(?<!\d)(\d{2})[.\-](\d{2})[.\-](\d{2})(?!\d)/;
const NAV = /^(더보기|more|이전|다음|처음|마지막|목록|글쓰기|검색|로그인|\d+|top|home|공지|notice)$/i;
const NOT_TITLE = /캘린더에 추가|calendar|다운로드|첨부파일|바로가기|미리보기|share|공유하기|개인정보\s*처리\s*방침|모바일 메뉴|목록으로 이동|이용약관|이메일무단수집/i;
// 따옴표 안의 ">"까지 고려해 <a ...> 태그를 읽는다
const ANCHOR = /<a\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/a>/gi;

const fmt = (y: string, m: string, d: string) => `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
const valid = (m: string, d: string) => Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31;

export function normDate(text: string): string | null {
  const m = text.match(DATE);
  if (m && valid(m[2], m[3])) return fmt(m[1], m[2], m[3]);
  const s = text.match(SHORT_DATE);
  if (s && valid(s[2], s[3])) return `20${s[1]}-${s[2]}-${s[3]}`;
  return null;
}

/** 링크 주소 확정. javascript:·# 링크는 상세 주소를 알 수 없으므로 null */
function resolve(href: string | undefined, base: string): string | null {
  if (!href) return null;
  const h = decodeEntities(href).trim();
  if (!h || h.startsWith("#") || /^(javascript|mailto|tel):/i.test(h)) return null;
  try {
    const u = new URL(h, base);
    return /^https?:$/.test(u.protocol) ? u.href : null;
  } catch { return null; }
}

/**
 * 링크가 onclick으로만 열리는 게시판 중 주소 규칙이 알려진 것
 * - go_board_view('7807'): 워드프레스 게시판 테마(서울대 학부대학·전공설계지원센터 등) → 사이트 주소/7807/
 */
function fromOnclick(onclick: string | undefined, base: string): string | null {
  const id = onclick?.match(/go_board_view\(\s*['"]?(\d+)['"]?\s*\)/)?.[1];
  return id ? new URL(`/${id}/`, base).href : null;
}

/**
 * 카드형 목록은 링크 안에 제목과 요약이 함께 들어 있다: 상태 표시·날짜만 있는 줄을 건너뛴 첫 줄을 제목으로 쓴다
 */
const STATUS_LINE = /^(접수\s*중|접수\s*마감|마감|모집\s*중|진행\s*중|종료|예정|새글|new|N|안내|공지|자세히\s*보기|더\s*보기|D-\d+|\[[^\]]{1,15}\])$/i;
export function firstLine(text: string): string {
  const lines = text.split("\n").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  const pick = lines.find((l) => l.length >= 6 && !STATUS_LINE.test(l) && !/^[\d\s.:()~\-/A-Za-z]+$/.test(l));
  return pick ?? lines.join(" ");
}

/** 제목 끝에 붙은 게시일·조회수·아이콘 문구를 떼고, 떼어 낸 게시일을 함께 돌려준다 */
export function cleanTitle(raw: string): { title: string; date: string | null } {
  let t = raw.replace(/\s+/g, " ").trim();
  let date: string | null = null;
  const tail = t.match(/\s(20\d{2}[.\-/]\d{1,2}[.\-/]\d{1,2})\.?(\s*조회\s*[\d,]+)?\s*$/);
  if (tail) { date = normDate(tail[1]); t = t.slice(0, tail.index).trim(); }
  // 게시판이 제목 뒤에 붙이는 표시(새 글·첨부·자세히 보기)와 행사 일시 꼬리표 제거
  for (let i = 0; i < 3; i++) {
    t = t.replace(/\s*(첨부파일 있음|첨부파일|Attachment|신규게시글|새로운 글|자세히 보기|NEW|새글|new)\s*$/i, "")
      .replace(/\s+20\d{2}\/\d{2}\/\d{2}\s+\d{1,2}:\d{2}(\s*~.*)?$/, "").trim();
  }
  // 앞에 붙은 상태·기간 표시 제거: "접수중 ", "마감 ", "안내 안내 ", "2026-12-02(Wed) 09:00 ~ 2026-12-15(Tue) 23:30 "
  for (let i = 0; i < 3; i++) {
    t = t.replace(/^(공지|notice|접수\s*중|접수\s*마감|마감|모집\s*중|진행\s*중|종료|예정|안내|앵커)\s+/i, "")
      .replace(/^20\d{2}[.\-/]\d{1,2}[.\-/]\d{1,2}\s*(\([^)]*\))?\s*(\d{1,2}:\d{2})?\s*~\s*20\d{2}[.\-/]\d{1,2}[.\-/]\d{1,2}\s*(\([^)]*\))?\s*(\d{1,2}:\d{2})?\s*/, "")
      .trim();
  }
  return { title: t, date };
}

export function parseBoard(html: string, baseUrl: string): BoardRow[] {
  const body = html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ");
  const blocks = body.split(/<(?=tr[\s>]|li[\s>])/i).slice(1);
  const rows: BoardRow[] = [];
  const seen = new Set<string>();
  for (const raw of blocks) {
    const block = "<" + raw.slice(0, 8000);
    const text = htmlToText(block);
    if (!DATE.test(text) && !SHORT_DATE.test(text)) continue;
    let best: { t: string; href?: string; onclick?: string } | null = null;
    for (const m of block.matchAll(ANCHOR)) {
      const attrs = m[1];
      const inner = firstLine(htmlToText(m[2]));
      const titleAttr = attrs.match(/\btitle="([^"]+)"/)?.[1];
      const t = (inner.length < 4 && titleAttr ? decodeEntities(titleAttr) : inner).replace(/\s+/g, " ").trim();
      if (t.length < 6 || NAV.test(t) || NOT_TITLE.test(t) || /[&=]\w+=/.test(t)) continue;
      if (!best || t.length > best.t.length) best = { t, href: attrs.match(/\bhref\s*=\s*"([^"]*)"/i)?.[1] ?? attrs.match(/\bhref\s*=\s*'([^']*)'/i)?.[1], onclick: attrs.match(/\bonclick\s*=\s*"([^"]*)"/i)?.[1] ?? attrs.match(/\bonclick\s*=\s*'([^']*)'/i)?.[1] };
    }
    if (!best) continue;
    const c = cleanTitle(best.t);
    if (c.title.length < 6) continue;
    // 게시일: 제목 끝의 날짜 → 제목을 뺀 나머지 칸의 날짜 → 아무 날짜 순
    const rest = text.replace(best.t, " ");
    const date = c.date ?? normDate(rest) ?? normDate(text);
    if (!date) continue;
    const detail = resolve(best.href, baseUrl) ?? fromOnclick(best.onclick, baseUrl);
    const key = c.title + "|" + date;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ title: c.title.slice(0, 200), url: detail ?? baseUrl, date, hasDetail: !!detail && detail !== baseUrl });
  }
  return rows;
}

/**
 * 제목에 적힌 행사일: "12/15(화) 미래수업포럼", "12월 16일(수) 포럼", "[12.18] 세미나"
 * 연도가 없으므로 게시일 기준으로 정한다(게시 월보다 2달 넘게 앞선 달이면 다음 해)
 */
export function titleEventDate(title: string, postedAt: string): string | null {
  const full = normDate(title);
  if (full) return full;
  const m = title.match(/(?<![\d.])(\d{1,2})\s*(?:\/|\.|월)\s*(\d{1,2})\s*일?\s*(?:\(\s*[월화수목금토일]\s*\)|(?=\s*[\])]))/);
  if (!m || !valid(m[1], m[2]) || !/^\d{4}-\d{2}/.test(postedAt)) return null;
  let y = Number(postedAt.slice(0, 4));
  if (Number(m[1]) < Number(postedAt.slice(5, 7)) - 2) y++;
  return fmt(String(y), m[1], m[2]);
}

/** 상세 본문에서 행사 일시를 찾는다 (일시·날짜·기간 항목 우선) */
export function findEventDate(text: string): string | null {
  const labeled = text.match(/(일\s*시|일\s*자|날\s*짜|기\s*간|행사일)\s*[:：]?\s*([^\n]{0,60})/);
  if (labeled) { const d = normDate(labeled[2]); if (d) return d; }
  const all = [...text.matchAll(DATE_G)].map((m) => (valid(m[2], m[3]) ? fmt(m[1], m[2], m[3]) : null)).filter(Boolean) as string[];
  return all[0] ?? null;
}
