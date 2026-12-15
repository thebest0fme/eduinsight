/**
 * 전국 4년제 대학 게시판 자동 탐색 도구
 *   npm run discover   →  src/config/univBoards.generated.json 생성 (사람이 검토 후 커밋)
 *
 * 1) 한국대학교육협의회 회원대학현황(공개 페이지)에서 대학명·누리집·설립구분·지역을 읽는다
 * 2) 각 대학 첫 화면에서
 *    - 대학 전체 공지·행사 게시판
 *    - 교수학습센터·교육혁신원 등 교육혁신 담당 부서 사이트 → 그 사이트의 공지·행사 게시판
 *    을 찾는다 (조직명이 학교마다 달라 여러 표현과 주소 모양으로 찾음)
 * 3) robots.txt가 허용하고, 범용 게시판 파서로 글 목록(날짜 포함 3건 이상, 최근 1년 이내 글)이 읽히는 게시판만 남긴다
 * 대학 누리집은 개편되므로 학기마다 한 번 다시 돌리는 것을 권장한다.
 */
import fs from "node:fs";
import path from "node:path";
import { parseRobots, robotsAllows, decodeBody } from "@/server/scrape";
import { parseBoard } from "@/server/collectors/univBoard";

const UA = "EduInsight/0.1 (education policy info service; respects robots.txt)";
const OUT = path.resolve("src/config/univBoards.generated.json");
const CONCURRENCY = 12;
const ONLY = process.argv.slice(2); // 특정 대학만: npm run discover -- 강원대학교 경북대학교

type Robots = ReturnType<typeof parseRobots>;
const robotsCache = new Map<string, Promise<Robots>>();
const lastHit = new Map<string, number>();

async function get(url: string): Promise<{ status: number; url: string; text: string }> {
  const host = new URL(url).host;
  const wait = (lastHit.get(host) ?? 0) + 1000 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastHit.set(host, Date.now());
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "ko" }, signal: AbortSignal.timeout(15000), redirect: "follow" });
      const buf = Buffer.from(await r.arrayBuffer());
      return { status: r.status, url: r.url, text: buf.length > 3_000_000 ? "" : decodeBody(buf, r.headers.get("content-type") ?? "") };
    } catch (e) {
      if (i >= 1) throw e;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

function robots(origin: string): Promise<Robots> {
  if (!robotsCache.has(origin)) {
    robotsCache.set(origin, get(origin + "/robots.txt")
      .then((r) => (r.status === 200 && !/<html/i.test(r.text) ? parseRobots(r.text) : r.status >= 500 ? { allow: [], disallow: ["/"] } : { allow: [], disallow: [] }))
      .catch(() => ({ allow: [], disallow: [] })));
  }
  return robotsCache.get(origin)!;
}
async function allowed(url: string) {
  const u = new URL(url);
  return robotsAllows(await robots(u.origin), u.pathname + u.search);
}

/** 학교 도메인의 공통 부분(예: kangwon.ac.kr). 다른 학교·외부 사이트 링크를 걸러 내는 데 쓴다 */
function baseDomain(host: string) {
  const parts = host.toLowerCase().split(".");
  // kangwon.ac.kr 처럼 2단계 국가 도메인이면 끝 3칸, skku.edu 처럼 일반 도메인이면 끝 2칸
  return /\.(ac|or|re|go|co)\.kr$/.test(host) ? parts.slice(-3).join(".") : parts.slice(-2).join(".");
}

interface Link { text: string; url: string }
function links(html: string, base: string): Link[] {
  const out: Link[] = [];
  for (const m of html.matchAll(/<a\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/a>/gi)) {
    const href = m[1].match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!href || /^(#|javascript:|mailto:|tel:)/i.test(href)) continue;
    const text = (m[2].replace(/<[^>]+>/g, " ") + " " + (m[1].match(/\btitle\s*=\s*"([^"]*)"/i)?.[1] ?? "")).replace(/\s+/g, " ").trim();
    try { out.push({ text: text.slice(0, 60), url: new URL(href.replace(/&amp;/g, "&"), base).href }); } catch { /* 잘못된 주소 */ }
  }
  return out;
}

const INNOV_TEXT = /교수\s*학습|교육\s*혁신|교육\s*개발|교수\s*지원|교수\s*역량|대학\s*혁신|혁신\s*사업|교육\s*성과|티칭|CTL|C\.T\.L|teaching/i;
const INNOV_HOST = /^(ctl|ctl\d|ectl|kuctl|khctl|itl|ile|iihe|ihe|edu-?innov|innov|tlc|celt|cte|eduinno|eduvation|teaching|cid|cue)\b/i;
const EVENT_BOARD = /행사|세미나|포럼|워크숍|워크샵|학술|특강|교육\s*프로그램|프로그램\s*안내/;
const NOTICE_BOARD = /공지|알림|소식|notice|news/i;
const SKIP_BOARD = /학사|장학|입학|입시|채용|입찰|취업|학생|생활관|기숙사|등록|졸업|수강|대학원|외국인|유학|국제|사진|갤러리|포토|영상|카드\s*뉴스|뉴스레터|웹진|언론|보도|FAQ|Q&A|자료실|규정/i;

interface Found { label: string; url: string; kind: "main" | "innov"; rows: number; latest: string }

async function testBoard(label: string, url: string, kind: Found["kind"]): Promise<Found | null> {
  try {
    if (!(await allowed(url))) return null;
    const r = await get(url);
    if (r.status !== 200) return null;
    const rows = parseBoard(r.text, r.url);
    const latest = rows.map((x) => x.date).sort().at(-1) ?? "";
    const yearAgo = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);
    if (rows.length < 3 || latest < yearAgo) return null;
    return { label, url: r.url, kind, rows: rows.length, latest };
  } catch { return null; }
}

function pickBoards(ls: Link[], domain: string, kind: Found["kind"]): Link[] {
  const same = ls.filter((l) => new URL(l.url).hostname.endsWith(domain) && !SKIP_BOARD.test(l.text) && l.text.length <= 20);
  const ev = same.filter((l) => EVENT_BOARD.test(l.text));
  const no = same.filter((l) => NOTICE_BOARD.test(l.text) && !EVENT_BOARD.test(l.text));
  const uniq = (a: Link[]) => a.filter((l, i) => a.findIndex((x) => x.url === l.url) === i);
  // 행사 이름 메뉴(미래수업포럼 등)는 소개 페이지인 경우가 많아, 공지 게시판 몫을 따로 남긴다
  // (2026-12-15 부산대: 행사 메뉴 5개가 몫을 다 써서 공지사항 게시판을 못 찾음)
  return uniq([...ev.slice(0, 3), ...no.slice(0, 3)]);
}

/**
 * 대학 첫 화면 열기
 * - 루트(/)를 robots.txt가 막고 특정 경로(예: /ko/)만 허용하면 그 허용 경로로 들어간다
 * - 첫 화면이 스크립트나 meta refresh로 다른 주소로 넘기는 짧은 페이지면 그 주소를 따라간다
 * - 링크가 10개 이상 있는 화면을 찾으면 성공
 */
async function openHome(raw: string): Promise<{ url: string; text: string } | { note: string }> {
  const origin = new URL(raw.replace(/^http:\/\//, "https://")).origin;
  const rb = await robots(origin);
  const candidates = [origin + "/"];
  for (const a of rb.allow) if (/^\/[\w-]+\/$/.test(a)) candidates.push(origin + a, origin + a + "index.do");
  let lastNote = "첫 화면 링크가 거의 없음(JavaScript로 그려지는 화면일 가능성)";
  const tried = new Set<string>();
  for (let i = 0; i < candidates.length && tried.size < 6; i++) {
    const url = candidates[i];
    if (tried.has(url)) continue;
    tried.add(url);
    if (!(await allowed(url))) { lastNote = "robots.txt가 첫 화면 수집 금지"; continue; }
    let h: { status: number; url: string; text: string };
    try { h = await get(url); } catch (e) {
      if (url.startsWith("https://")) { try { h = await get(url.replace("https://", "http://")); } catch { lastNote = `접속 오류: ${(e as Error).message}`; continue; } }
      else { lastNote = `접속 오류: ${(e as Error).message}`; continue; }
    }
    if (h.status >= 400) { lastNote = `첫 화면 응답 오류(${h.status})`; continue; }
    if (links(h.text, h.url).length >= 10) return h;
    // 짧은 이동용 페이지: meta refresh, location.href="...", location.replace("...")
    if (h.text.length < 6000) {
      const targets = [
        ...h.text.matchAll(/http-equiv=["']?refresh["']?[^>]*url=([^"'>\s]+)/gi),
        ...h.text.matchAll(/location(?:\.href)?\s*=\s*["']([^"']+)["']/g),
        ...h.text.matchAll(/location\.replace\(\s*["']([^"']+)["']/g),
      ].map((m) => m[1]).filter((t) => !t.includes("+"));
      for (const t of targets) { try { candidates.push(new URL(t, h.url).href); } catch { /* 무시 */ } }
    }
  }
  return { note: lastNote };
}

/**
 * 교육혁신 담당 부서 사이트를 흔한 주소로 직접 찾아보기
 * 대학 첫 화면이 JavaScript로 그려지거나 부서 링크가 없으면 위 방법으로는 못 찾는다(2026-12-15 부산대 미래수업포럼 누락 사례:
 * 부산대 첫 화면이 JavaScript라 교수학습지원센터 ctl.pusan.ac.kr를 찾지 못함). 그래서 ctl.학교도메인 같은 흔한 주소를 열어 본다.
 */
const INNOV_GUESS = ["ctl", "tlc", "ile", "celt", "cte", "iihe", "innov", "eduinno", "ctl2"];
async function guessInnov(domain: string): Promise<Found[]> {
  const found: Found[] = [];
  for (const sub of INNOV_GUESS) {
    if (found.length >= 3) break;
    const origin = `https://${sub}.${domain}`;
    try {
      // 루트(/)가 스크립트로 사이트를 고르는 대학 CMS(K2Web 등)는 /ctl/index.do 같은 사이트 주소를 직접 연다
      let h: { status: number; url: string; text: string } | null = null;
      let ls: Link[] = [];
      for (const p of ["/", `/${sub}/index.do`, `/sites/${sub}/index.do`]) {
        if (!(await allowed(origin + p))) continue;
        const x = await get(origin + p);
        if (x.status >= 400 || !new URL(x.url).hostname.endsWith(domain)) continue;
        const xl = links(x.text, x.url);
        if (xl.length >= 10) { h = x; ls = xl; break; }
      }
      if (!h) continue;
      const siteName = (h.text.match(/<title[^>]*>([^<]{2,60})<\/title>/i)?.[1] ?? sub).replace(/\s+/g, " ").trim().slice(0, 20);
      // 첫 화면의 "더보기" 링크는 대개 게시판 목록 그 자체다
      for (const l of pickBoards(ls.map((x) => ({ ...x, text: x.text.replace(/\s*더\s*보기\s*$/, "") })), domain, "innov")) {
        if (found.length >= 3) break;
        const f = await testBoard(`${siteName} ${l.text}`.trim(), l.url, "innov");
        if (f && !found.some((x) => x.url === f.url)) found.push(f);
      }
    } catch { /* 주소 없음(DNS 실패 등): 다음 후보 */ }
  }
  return found;
}

interface Univ { univ: string; home: string; type: string; region: string }
interface Result extends Univ { boards: Found[]; note?: string }

async function discover(u: Univ): Promise<Result> {
  const res: Result = { ...u, boards: [] };
  try {
    const h = await openHome(u.home);
    if ("note" in h) {
      // 첫 화면을 못 읽어도 교육혁신 부서 사이트는 흔한 주소로 찾아본다
      const guessed = await guessInnov(baseDomain(new URL(u.home.replace(/^http:\/\//, "https://")).hostname));
      return guessed.length ? { ...res, boards: guessed, note: `첫 화면은 못 읽음(${h.note}) · 교육혁신 부서 게시판만 연결` } : { ...res, note: h.note };
    }
    const domain = baseDomain(new URL(h.url).hostname);
    const ls = links(h.text, h.url);

    const found: Found[] = [];
    // 1) 대학 전체 공지·행사 게시판
    for (const l of pickBoards(ls, domain, "main")) {
      if (found.filter((f) => f.kind === "main").length >= 2) break;
      const f = await testBoard(l.text, l.url, "main");
      if (f) found.push(f);
    }
    // 2) 교육혁신 담당 부서 사이트(교수학습센터·교육혁신원 등) → 그 안의 게시판
    const innovSites = ls.filter((l) => {
      const host = new URL(l.url).hostname;
      return host.endsWith(domain) && (INNOV_TEXT.test(l.text) || INNOV_HOST.test(host.split(".")[0]));
    });
    const seenSite = new Set<string>();
    for (const s of innovSites) {
      const key = new URL(s.url).host + new URL(s.url).pathname.split("/").slice(0, 3).join("/");
      if (seenSite.has(key) || seenSite.size >= 3) continue;
      seenSite.add(key);
      try {
        if (!(await allowed(s.url))) continue;
        const sh = await get(s.url);
        if (sh.status >= 400) continue;
        const direct = await testBoard(s.text, sh.url, "innov"); // 링크가 곧 게시판인 경우
        if (direct) { found.push({ ...direct, label: s.text }); continue; }
        const siteName = s.text.replace(/\s*(바로가기|open_in_new|새창)\s*/g, "").slice(0, 20);
        for (const l of pickBoards(links(sh.text, sh.url), domain, "innov")) {
          if (found.filter((f) => f.kind === "innov").length >= 3) break;
          const f = await testBoard(`${siteName} ${l.text}`.trim(), l.url, "innov");
          if (f) found.push(f);
        }
      } catch { /* 다음 사이트 */ }
    }
    // 3) 첫 화면에서 교육혁신 부서 게시판을 못 찾았으면 흔한 주소(ctl.학교도메인 등)로 찾아본다
    if (!found.some((f) => f.kind === "innov")) found.push(...await guessInnov(domain));
    const seen = new Set<string>();
    res.boards = found.filter((f) => (seen.has(f.url) ? false : (seen.add(f.url), true)));
    if (!res.boards.length) res.note = "읽을 수 있는 게시판을 찾지 못함(robots 금지·JavaScript 화면·구조 미지원)";
  } catch (e) {
    res.note = `접속 오류: ${(e as Error).message}`.slice(0, 80);
  }
  return res;
}

/** 대교협 회원대학현황(공개 페이지)에서 전국 4년제 대학 목록 */
async function memberList(): Promise<Univ[]> {
  const out: Univ[] = [];
  for (let p = 1; p <= 40; p++) {
    const r = await get(`https://www.kcue.or.kr/about/sub02/tab/sub07.php?pagenumber=${p}`);
    const tbody = r.text.slice(r.text.indexOf("<tbody"), r.text.indexOf("</tbody>"));
    const rows = [...tbody.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => {
      const a = m[1].match(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/);
      const tds = [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => x[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
      return a ? { univ: a[2].trim(), home: a[1].trim(), type: tds[0] ?? "", region: tds[1] ?? "" } : null;
    }).filter(Boolean) as Univ[];
    if (!rows.length) break;
    out.push(...rows);
  }
  return out;
}

const all = await memberList();
console.log(`대교협 회원대학 ${all.length}곳`);
const targets = ONLY.length ? all.filter((u) => ONLY.some((o) => u.univ.includes(o))) : all;
const results: Result[] = [];
let done = 0;
const queue = [...targets];
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  for (let u = queue.shift(); u; u = queue.shift()) {
    const r = await discover(u);
    results.push(r);
    done++;
    console.log(`[${done}/${targets.length}] ${r.univ}: ${r.boards.length ? r.boards.map((b) => `${b.kind === "innov" ? "★" : ""}${b.label}`).join(", ") : "— " + r.note}`);
  }
}));
results.sort((a, b) => a.univ.localeCompare(b.univ, "ko"));

// 일부 대학만 다시 돌린 경우 기존 결과와 합친다
let merged = results;
if (ONLY.length && fs.existsSync(OUT)) {
  const prev = JSON.parse(fs.readFileSync(OUT, "utf8")).universities as Result[];
  merged = [...prev.filter((p) => !results.some((r) => r.univ === p.univ)), ...results].sort((a, b) => a.univ.localeCompare(b.univ, "ko"));
}
fs.writeFileSync(OUT, JSON.stringify({
  generatedAt: new Date().toISOString(),
  source: "한국대학교육협의회 회원대학현황 + 각 대학 누리집 자동 탐색 (scripts/discover-boards.mts)",
  universities: merged,
}, null, 1));
const ok = merged.filter((r) => r.boards.length);
console.log(`\n완료: ${merged.length}곳 중 ${ok.length}곳 게시판 확보 (교육혁신 부서 게시판 보유 ${merged.filter((r) => r.boards.some((b) => b.kind === "innov")).length}곳), 게시판 ${ok.reduce((s, r) => s + r.boards.length, 0)}개 → ${OUT}`);
