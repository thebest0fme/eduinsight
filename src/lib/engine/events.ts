import { CEREMONY, CLOSED_SIGNS, EVENT_TYPE, EXCLUDE, OPEN_SIGNS, ROUTINE_FD, SKILL_TRAINING, STUDENT_ONLY, TOPICS } from "@/config/univEvents";
import { similarity } from "./sameNotice";

/**
 * 대학 행사 게시물 분류 (규칙 기반, 생성형 AI 미사용)
 * - 제목에 행사 형태(포럼·워크숍·성과공유회·페어 등)와 교육혁신·대학혁신(행정혁신 포함) 주제가 모두 있어야 대상
 * - AI·디지털 역량 함양 교육(자격·활용 교육·실습 등)은 제외
 * - 학생 대상 프로그램, 채용·장학·학사 행정 게시물은 제외
 * - 본문에서 대상이 그 학교 구성원으로 한정된 행사(예: "대상자: ○○대학교 전임교원")는 제외
 * - 시상·기념·의례성 행사는 외부 공개 근거가 없으면 제외
 * - 외부 공개 여부는 본문 문구로만 판단하고, 근거가 없으면 "확인 필요"로 둔다(추정하지 않음)
 */
export type Openness = "외부 공개" | "확인 필요" | "학내 대상";

export interface EventClass {
  relevant: boolean;
  types: string[];
  topics: string[];
  openness: Openness;
  openEvidence: string[];
  closedEvidence: string[];
  excluded?: string;
}

const uniq = (a: string[]) => [...new Set(a)];
const allMatches = (re: RegExp, text: string, max = 3) =>
  uniq([...text.matchAll(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"))].map((m) => m[0].trim())).slice(0, max);

/** @param body 상세 페이지의 본문 핵심부(coreBody로 메뉴·바닥글을 걸러 낸 것) */
export function classifyEvent(title: string, body = ""): EventClass {
  const types = allMatches(EVENT_TYPE, title);
  // 주제는 제목에서만 판단(본문까지 보면 메뉴·부수 내용 때문에 범위가 넓어짐)
  const topics = TOPICS.filter((t) => t.pattern.test(title)).map((t) => t.name);
  const openEvidence = allMatches(OPEN_SIGNS, body);
  const closedEvidence = allMatches(CLOSED_SIGNS, body);
  const openness: Openness = openEvidence.length && !closedEvidence.length ? "외부 공개"
    : closedEvidence.length && !openEvidence.length ? "학내 대상" : "확인 필요";
  const ceremony = title.match(CEREMONY)?.[0];
  // 제외 사유: 행정 공지 → 학생 대상 → 학내 구성원 대상 → (외부 공개 근거 없는) 시상·기념 행사
  const ex = title.match(EXCLUDE)?.[0]
    ?? title.match(STUDENT_ONLY)?.[0]
    ?? (title.match(SKILL_TRAINING) ? `역량 교육 과정(${title.match(SKILL_TRAINING)![0]})` : undefined)
    ?? (openness === "학내 대상" ? `학내 구성원 대상(${closedEvidence[0]})` : undefined)
    ?? (ceremony && !openEvidence.length ? `학내 시상·기념 행사(${ceremony})` : undefined)
    ?? (ROUTINE_FD.test(title) && !openEvidence.length ? `학내 교원 연수 추정(${title.match(ROUTINE_FD)![0]}, 외부 공개 근거 없음)` : undefined);
  return { relevant: !ex && types.length > 0 && topics.length > 0, types, topics, openness, openEvidence, closedEvidence, excluded: ex };
}

/**
 * 분류 규칙 버전. 공개 여부처럼 본문을 다시 읽어야 하는 규칙을 바꾸면 1 올린다.
 * 이전 버전으로 저장된 행사는 다음 수집 때 상세 페이지를 다시 읽고, 그 전까지는 표시하지 않는다.
 */
export const RULES_VERSION = 4;

/**
 * 저장된 자료를 화면에 내보낼 때도 같은 제외 기준을 적용한다(이전 수집분 포함)
 * @param candidates true면 기본 주제에 안 맞는 행사(주제어 후보)도 남긴다. 화면의 "내 주제어"로 찾을 때 쓴다
 */
export function keepEvent(e: { title: string; openness: Openness; openEvidence: string[]; rulesVersion?: number }, candidates = false): boolean {
  if ((e.rulesVersion ?? 0) !== RULES_VERSION) return false;
  if (e.openness === "학내 대상") return false;
  const t = classifyEvent(e.title);
  // 시상·기념, 정기 교수법 연수는 저장된 본문 근거(openEvidence)로 다시 판단
  if (t.excluded && !/^학내 (시상|교원 연수)/.test(t.excluded)) return false;
  if (!t.types.length) return false; // 규칙이 바뀌면 이전 수집분에도 다시 적용
  if (!t.topics.length && !candidates) return false;
  if ((CEREMONY.test(e.title) || ROUTINE_FD.test(e.title)) && !e.openEvidence.length) return false;
  return true;
}

/**
 * 이용자가 추가한 주제어("내 주제어")를 비교용 조각으로 나눈다.
 * 띄어쓰기·대소문자·문장부호는 무시하고, "유연한"→"유연", "디지털화"→"디지털"처럼 흔한 끝말은 뗀다.
 * 조각이 여러 개면 모두 들어 있어야 맞는 것으로 본다: "유연한 교육과정" ↔ "교육과정 유연화 포럼"
 */
const norm = (s: string) => s.toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
export function keywordTerms(kw: string): string[] {
  return kw.split(/[\s,·/]+/).map(norm)
    .map((w) => (/[가-힣]$/.test(w) && w.length >= 3 ? w.replace(/(적인|하는|한|화|적|의|을|를|과|와)$/, "") : w))
    .filter((w) => w.length >= 2);
}
export function matchesKeyword(text: string, kw: string): boolean {
  const terms = keywordTerms(kw);
  if (!terms.length) return false;
  const t = norm(text);
  return terms.every((x) => t.includes(x));
}

const STOP =/copyright|all rights reserved|개인정보\s*처리\s*방침|이메일\s*무단\s*수집|이전\s*글|다음\s*글|^목록$|관련\s*사이트|패밀리\s*사이트|주소\s*:|TEL\s*[:.]|우편번호/i;

/**
 * 상세 페이지 텍스트에서 게시물 본문만 고른다.
 * 메뉴는 짧은 줄이 많으므로 12자 미만 줄을 빼고, 제목이 나오는 곳부터 바닥글(저작권·이전글 등) 전까지만 쓴다.
 */
export function coreBody(pageText: string, title: string): string {
  const lines = pageText.split("\n").map((s) => s.trim());
  const norm = (s: string) => s.replace(/&amp;/g, "&").replace(/[\s「」『』<>()[\]'"“”‘’]/g, "");
  const key = norm(title).slice(0, 12);
  // 제목이 "최근 게시물" 목록 등에 먼저 나올 수 있으므로, 이전글·다음글 줄을 뺀 마지막 위치(글 머리)를 쓴다
  const found = lines.findLastIndex((l) => norm(l).includes(key) && !/이전\s*글|다음\s*글/.test(l));
  // 제목을 찾지 못하면 메뉴를 본문으로 오인할 수 있으므로 본문 판단을 하지 않는다
  if (found < 0) return "";
  const start = found + 1;
  const out: string[] = [];
  for (const l of lines.slice(start)) {
    if (STOP.test(l)) break;
    if (l.length >= 12 || /^(일\s*시|장\s*소|대\s*상|주\s*최|주\s*관)/.test(l)) out.push(l);
    if (out.join("\n").length > 4000) break;
  }
  return out.join("\n");
}

/** 같은 글이 번호·말머리만 달리 두 번 잡히는 것을 막기 위한 비교용 제목 */
export function titleKey(title: string): string {
  // 협의체가 옮겨 실을 때 붙이는 "○○대학교 ○○센터 " 머리도 뗀다 (대교협의 서울대 전공설계지원센터 행사 사례)
  return title.replace(/^(\d+|공지|notice)\s+/i, "").replace(/^(\[[^\]]{1,20}\]\s*)+/, "").replace(/^[가-힣]{2,12}(대학교|대학)\s+([가-힣A-Za-z]{2,20}(센터|연구소|사업단|본부|원)\s+)?/, "").replace(/\s+\d{1,3}$/, "").replace(/[\s「」『』<>()\[\]'"“”‘’·.,!?~-]/g, "").replace(/(개최|안내|알림|공지|행사)+$/, "").toLowerCase();
}

/**
 * 여러 출처에서 모은 행사의 중복 제거
 * - 우선순위: 대학 게시판 > 협의체 게시판 > 언론 보도 (원문에 가까운 쪽을 남김)
 * - 같은 글: titleKey가 같으면 중복
 * - 언론 보도: 같은 기관이고 30일 안에 나온 글 중 제목이 비슷하면(글자쌍 유사도 0.5 이상) 중복
 * - 남기는 글에 행사일이 없으면 지운 글의 행사일을 가져온다(포스터 이미지만 있는 원문 등)
 */
export interface EvLike { univ: string; group?: string; source?: "board" | "news"; title: string; postedAt: string; eventDate?: string }
const rank = (e: EvLike) => (e.source === "news" ? 2 : e.group === "협의체" ? 1 : 0);
const looseKey = (t: string) => titleKey(t.replace(/^[^\s,]{2,15}(대학교|대)\s*[,·]?\s*/, ""));
export function dedupeEvents<T extends EvLike>(list: T[]): T[] {
  const kept: T[] = [];
  const byKey = new Map<string, T>();
  for (const e0 of [...list].sort((a, b) => rank(a) - rank(b))) {
    const e = { ...e0 };
    const k = titleKey(e.title);
    const dup = byKey.get(k) ?? (e.source === "news"
      ? kept.find((x) => x.univ === e.univ && Math.abs(Date.parse(x.postedAt) - Date.parse(e.postedAt)) <= 30 * 864e5 && similarity(looseKey(x.title), looseKey(e.title)) >= 0.5)
      : undefined);
    if (dup) { if (!dup.eventDate && e.eventDate) dup.eventDate = e.eventDate; continue; }
    byKey.set(k, e);
    kept.push(e);
  }
  return kept;
}

/** 본문에서 일시·대상·장소 항목 주변을 짧게 발췌 (원문 전체를 옮기지 않음) */
export function excerpt(body: string, max = 320): string {
  const lines = body.split("\n").map((s) => s.trim()).filter(Boolean);
  const picked = lines.filter((l) => /^(□|○|-|·|ㅇ|\*|\d+\.)?\s*(일\s*시|일\s*자|장\s*소|대\s*상|주\s*제|주\s*최|주\s*관|신청|참가|문\s*의)/.test(l)).slice(0, 6);
  const out = (picked.length ? picked : lines.slice(0, 2)).join(" / ");
  return out.length > max ? out.slice(0, max) + "…" : out;
}
