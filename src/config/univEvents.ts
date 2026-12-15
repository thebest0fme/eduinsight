/**
 * 대학 교육혁신 행사 — 수집 대상 게시판과 분류 규칙 (교직원이 수정하는 설정 파일)
 *
 * 수집 대상 = ① 자동 탐색 결과(univBoards.generated.json, `npm run discover`로 갱신)
 *           + ② 직접 확인해 넣은 대학 게시판(MANUAL_BOARDS: 자동 탐색이 못 여는 대학 보완)
 *           + ③ 협의체 게시판(ASSOC_BOARDS)
 * 게시판 추가: MANUAL_BOARDS나 ASSOC_BOARDS에 한 줄 추가 → `npm run collect`로 확인.
 *   - robots.txt가 막은 게시판은 자동으로 건너뛴다(오류로 표시).
 *   - 목록이 JavaScript로 그려지는 게시판은 읽을 수 없다(0건으로 표시).
 */
import generated from "./univBoards.generated.json";

/** region: 시도 이름(대교협 회원대학현황 기준) 또는 "협의체" */
export type Region = string;
export interface Board {
  univ: string;
  region: Region;
  group: "대학" | "협의체";
  label: string;
  url: string;
  /** innov = 교수학습센터·교육혁신원 등 교육혁신 담당 부서 게시판 */
  kind?: "main" | "innov";
}

/** 국가거점국립대학교 (지역 필터의 "거점국립대" 선택용) */
export const FLAGSHIP = ["강원대학교", "경북대학교", "경상국립대학교", "부산대학교", "서울대학교", "전남대학교", "전북대학교", "제주대학교", "충남대학교", "충북대학교"];

const U = (univ: string, region: string, label: string, url: string, kind: Board["kind"] = "main"): Board => ({ univ, region, group: "대학", label, url, kind });

/** ② 직접 확인해 넣은 대학 게시판 (2026-12-10 접속·robots.txt 확인) */
export const MANUAL_BOARDS: Board[] = [
  U("강원대학교", "강원특별자치도", "일반공지", "https://www.kangwon.ac.kr/ko/bbs/504/list.do"),
  U("강원대학교", "강원특별자치도", "행사안내", "https://www.kangwon.ac.kr/ko/bbs/715/list.do"),
  U("경북대학교", "대구광역시", "공지", "https://www.knu.ac.kr/wbbs/wbbs/bbs/btin/list.action?bbs_cde=1&menu_idx=67"),
  U("경북대학교", "대구광역시", "행사", "https://www.knu.ac.kr/wbbs/wbbs/bbs/btin/list.action?bbs_cde=11&menu_idx=73"),
  U("경상국립대학교", "경상남도", "공지사항", "https://www.gnu.ac.kr/main/na/ntt/selectNttList.do?mi=1126&bbsId=1028"),
  U("경상국립대학교", "경상남도", "학술/행사", "https://www.gnu.ac.kr/main/na/ntt/selectNttList.do?mi=1131&bbsId=1032"),
  U("부산대학교", "부산광역시", "공지/참여", "https://www.pusan.ac.kr/kor/CMS/Board/Board.do?mCode=MN095"),
  // 2026-12-15 추가: 미래수업포럼 등 교수 대상 행사는 교수학습지원센터에만 게시됨 (본부 첫 화면이 JavaScript라 자동 탐색이 못 찾음)
  U("부산대학교", "부산광역시", "교수학습지원센터 교수 공지사항", "https://ctl.pusan.ac.kr/ctl/13296/subview.do", "innov"),
  U("충남대학교", "대전광역시", "교육혁신본부 공지", "https://ile.cnu.ac.kr/ile/community/notice.do", "innov"),
  U("건국대학교", "서울특별시", "교수학습센터 소식", "https://ctl.konkuk.ac.kr/ctl/16116/subview.do", "innov"),
  U("경희대학교", "서울특별시", "공지사항", "https://www.khu.ac.kr/kor/user/bbs/BMSR00040/list.do?menuNo=200316"),
  U("경희대학교", "서울특별시", "교수학습개발원 공지", "https://khctl.khu.ac.kr/khctl/user/bbs/BMSR00040/list.do?menuNo=14300077", "innov"),
  U("고려대학교", "서울특별시", "공지사항", "https://www.korea.ac.kr/ko/567/subview.do"),
  U("광운대학교", "서울특별시", "알림광장", "https://www.kw.ac.kr/ko/life/notice.jsp"),
  U("국민대학교", "서울특별시", "공지사항", "https://www.kookmin.ac.kr/user/kmuNews/notice/index.do"),
  U("국민대학교", "서울특별시", "특강 및 행사", "https://www.kookmin.ac.kr/user/kmuNews/specBbs/thursdayLecture/index.do"),
  U("동국대학교", "서울특별시", "일반공지", "https://www.dongguk.edu/article/GENERALNOTICES/list"),
  U("동국대학교", "서울특별시", "학술공지", "https://www.dongguk.edu/article/HAKSULNOTICE/list"),
  U("명지대학교", "서울특별시", "교수학습개발센터 공지", "https://ctl.mju.ac.kr/ctl/5259/subview.do", "innov"),
  U("삼육대학교", "서울특별시", "행사공지", "https://www.syu.ac.kr/university-square/notice/event/"),
  U("서울교육대학교", "서울특별시", "대학소식", "https://www.snue.ac.kr/snue/na/ntt/selectNttList.do?mi=1309&bbsId=1082"),
  U("서울대학교", "서울특별시", "일반공지", "https://www.snu.ac.kr/snunow/notice/genernal"),
  // 2026-12-11 추가: Academic Advising Forum 등 학사·전공설계 행사는 본부 공지가 아니라 학부대학·전공설계지원센터에만 올라옴
  U("서울대학교", "서울특별시", "학부대학 공지사항", "https://snuc.snu.ac.kr/%ea%b3%b5%ec%a7%80%ec%82%ac%ed%95%ad/", "innov"),
  U("서울대학교", "서울특별시", "전공설계지원센터 공지", "https://advising.snu.ac.kr/category/board_3_GN_44WyCJtw_20201202131822/", "innov"),
  U("세종대학교", "서울특별시", "공지사항", "https://www.sejong.ac.kr/kor/intro/notice1.do"),
  U("숙명여자대학교", "서울특별시", "대학공지", "https://www.sookmyung.ac.kr/kr/news/important-notice.do"),
  U("숙명여자대학교", "서울특별시", "주요 행사", "https://www.sookmyung.ac.kr/kr/news/event.do"),
  U("숭실대학교", "서울특별시", "공지사항", "https://scatch.ssu.ac.kr/%ea%b3%b5%ec%a7%80%ec%82%ac%ed%95%ad/"),
  U("숭실대학교", "서울특별시", "교수학습혁신센터 공지", "https://ctl.ssu.ac.kr/%ea%b3%b5%ec%a7%80%ec%82%ac%ed%95%ad/", "innov"),
  U("숭실대학교", "서울특별시", "대학교육혁신원 공지", "https://iihe.ssu.ac.kr/%ea%b3%b5%ec%a7%80%ec%82%ac%ed%95%ad/", "innov"),
  U("이화여자대학교", "서울특별시", "공지사항", "https://www.ewha.ac.kr/ewha/news/notice.do"),
  U("한성대학교", "서울특별시", "공지사항", "https://www.hansung.ac.kr/hansung/6172/subview.do"),
  U("홍익대학교", "서울특별시", "공지사항", "https://www.hongik.ac.kr/kr/newscenter/notice.do"),
  U("홍익대학교", "서울특별시", "행사·공모전", "https://www.hongik.ac.kr/kr/newscenter/event-contest.do"),
];

const A = (org: string, label: string, url: string): Board => ({ univ: org, region: "협의체", group: "협의체", label, url, kind: "innov" });

/** ③ 학교 협의체·고등교육 기관 게시판 (2026-12-10 접속·robots.txt 확인) */
export const ASSOC_BOARDS: Board[] = [
  A("한국대학교육협의회", "공지사항", "https://www.kcue.or.kr/notice/sub01.php"),
  A("한국사학진흥재단", "공지사항", "https://www.kasfo.or.kr/bbs/kasfo/352/artclList.do"),
  A("한국사학진흥재단", "알림", "https://www.kasfo.or.kr/bbs/kasfo/314/artclList.do"),
  A("한국교양기초교육원", "공지사항", "https://www.konige.kr/notice/notice.php"),
  A("한국교양기초교육원", "대학별 소식", "https://www.konige.kr/notice/news.php"),
];

/** 협의체 중 아직 연결하지 못한 곳 (공식 누리집 주소를 확인하지 못함) */
export const ASSOC_PENDING: { univ: string; reason: string }[] = [
  { univ: "국가거점국립대학교총장협의회", reason: "독립 누리집을 찾지 못함 (회원 거점국립대 게시판으로 대신 수집)" },
  { univ: "한국원격대학협의회(사이버대학)", reason: "공식 누리집 주소를 확인하지 못함 — 주소를 알려주시면 추가" },
  { univ: "대학교육개발센터협의회(KACTL)", reason: "공식 누리집 주소를 확인하지 못함 — 주소를 알려주시면 추가" },
  { univ: "한국대학교육협의회 정책세미나·포럼", reason: "목록이 JavaScript로 표시되어 읽을 수 없음 (공지사항 게시판으로 대신 수집)" },
];

/**
 * ④ 교육 전문 언론의 전체 기사 RSS (2026-12-11 robots.txt 확인: 모두 /admin/ 등만 금지)
 * 게시판에 직접 접속하지 못하는 대학·부서의 행사를 보도로 보완한다. 기사 본문은 읽지 않고 RSS의 제목·요약·날짜만 쓴다.
 * 제외: 구글 뉴스(robots.txt가 RSS 경로 금지), 대학저널(AI 수집기 차단 표시, RSS 없음), 네이버 뉴스(검색 결과 수집 안 함)
 */
export interface NewsFeed { name: string; url: string; home: string }
export const NEWS_FEEDS: NewsFeed[] = [
  { name: "한국대학신문", url: "https://news.unn.net/rss/allArticle.xml", home: "https://news.unn.net/" },
  { name: "교수신문", url: "https://www.kyosu.net/rss/allArticle.xml", home: "https://www.kyosu.net/" },
  { name: "유니프레스", url: "https://www.unipress.co.kr/rss/allArticle.xml", home: "https://www.unipress.co.kr/" },
  { name: "베리타스알파", url: "https://www.veritas-a.com/rss/allArticle.xml", home: "https://www.veritas-a.com/" },
  { name: "에듀프레스", url: "https://www.edupress.kr/rss/allArticle.xml", home: "https://www.edupress.kr/" },
  { name: "교육플러스", url: "https://www.edpl.co.kr/rss/allArticle.xml", home: "https://www.edpl.co.kr/" },
];

interface GenUniv { univ: string; type: string; region: string; boards: { label: string; url: string; kind: "main" | "innov" }[]; note?: string }
const GEN = (generated as { universities: GenUniv[] }).universities;

/** ① + ② + ③ (같은 주소는 한 번만) */
export const BOARDS: Board[] = (() => {
  const all = [
    ...MANUAL_BOARDS,
    // 자동 탐색이 http 주소로 찾은 게시판은 https로 읽는다(수집기는 https만 허용, 2026-12-15 동아대·배재대 등 7개 사례)
    ...GEN.flatMap((u) => u.boards.map((b) => U(u.univ, u.region, b.label, b.url.replace(/^http:\/\//, "https://"), b.kind))),
    ...ASSOC_BOARDS,
  ];
  const seen = new Set<string>();
  return all.filter((b) => (seen.has(b.url) ? false : (seen.add(b.url), true)));
})();

/** 수집하지 못하는 대학과 사유 (자동 탐색 결과에서, 직접 넣은 게시판이 있는 대학은 제외) */
export const UNCOVERED: { univ: string; region: Region; reason: string }[] = [
  ...GEN.filter((u) => !u.boards.length && !MANUAL_BOARDS.some((m) => m.univ === u.univ))
    .map((u) => ({ univ: u.univ, region: u.region, reason: u.note ?? "게시판을 찾지 못함" })),
  ...ASSOC_PENDING.map((a) => ({ univ: a.univ, region: "협의체", reason: a.reason })),
];

/**
 * 언론 보도에서 기관을 알아보기 위한 이름 목록: 대교협 회원대학 + 직접 넣은 대학 + 협의체
 * 보도는 "서울대", "국립군산대"처럼 줄여 쓰므로 줄임말도 함께 둔다
 */
export interface Org { name: string; region: Region; group: "대학" | "협의체"; aliases: string[] }
const ENGLISH: Record<string, string[]> = {
  "한국과학기술원": ["KAIST", "카이스트"], "포항공과대학교": ["POSTECH", "포스텍"], "울산과학기술원": ["UNIST", "유니스트"],
  "대구경북과학기술원": ["DGIST", "디지스트"], "광주과학기술원": ["GIST", "지스트"],
};
const shortNames = (n: string) => {
  const bare = n.replace(/^국립/, "");
  return [...new Set([n, bare, bare.replace(/대학교$/, "대"), n.replace(/대학교$/, "대"), ...(ENGLISH[n] ?? [])])].filter((a) => a.length >= 3 || /^[A-Z]+$/.test(a));
};
export const ORGS: Org[] = (() => {
  const m = new Map<string, Org>();
  for (const u of GEN) m.set(u.univ, { name: u.univ, region: u.region, group: "대학", aliases: shortNames(u.univ) });
  for (const b of MANUAL_BOARDS) if (!m.has(b.univ)) m.set(b.univ, { name: b.univ, region: b.region, group: "대학", aliases: shortNames(b.univ) });
  // 대교협 회원대학 목록에 없는 과학기술원 (보도에 자주 나옴)
  for (const [n, region] of [["한국과학기술원", "대전광역시"], ["울산과학기술원", "울산광역시"], ["대구경북과학기술원", "대구광역시"], ["광주과학기술원", "광주광역시"]] as const)
    if (!m.has(n)) m.set(n, { name: n, region, group: "대학", aliases: shortNames(n) });
  const assoc: [string, string[]][] = [
    ["한국대학교육협의회", ["대교협"]], ["한국사학진흥재단", []], ["한국교양기초교육원", []],
    ["한국원격대학협의회", ["원격대학협의회"]], ["대학교육개발센터협의회", ["KACTL"]], ["국가거점국립대학교총장협의회", ["거점국립대총장협의회"]],
    ["한국전문대학교육협의회", ["전문대교협"]], ["한국사립대학총장협의회", ["사총협"]],
  ];
  for (const [n, extra] of assoc) m.set(n, { name: n, region: "협의체", group: "협의체", aliases: [n, ...extra] });
  return [...m.values()];
})();

/**
 * 제목·요약에서 기관 찾기: 가장 먼저 나오는 기관(보도의 주어), 같은 위치면 더 긴 이름.
 * 앞 글자가 한글·영문이면 다른 이름의 일부로 본다(대구가톨릭대 안의 가톨릭대).
 * 줄임말 뒤에 한글이 바로 붙으면 조사(의·는·가 등)나 "생"(서울대생)일 때만 인정한다(서울대공원 방지).
 */
const AFTER_SHORT = /^(의|은|는|이|가|와|과|에|를|도|생|측|,)/;
export function findOrg(text: string): Org | null {
  let best: { org: Org; len: number; at: number } | null = null;
  for (const org of ORGS) for (const a of org.aliases) {
    let i = text.indexOf(a);
    while (i >= 0) {
      const prev = i > 0 ? text[i - 1] : "";
      const rest = text.slice(i + a.length);
      const okPrev = !/[가-힣A-Za-z]/.test(prev);
      const okNext = /^[A-Za-z]+$/.test(a) ? !/^[A-Za-z]/.test(rest)
        : a.endsWith("대학교") || a === org.name ? true
        : !/^[가-힣]/.test(rest) || AFTER_SHORT.test(rest);
      if (okPrev && okNext && (!best || i < best.at || (i === best.at && a.length > best.len))) best = { org, len: a.length, at: i };
      i = text.indexOf(a, i + 1);
    }
  }
  return best?.org ?? null;
}

/** 화면 필터용 지역 목록 */
export const REGIONS: string[] = [...new Set(BOARDS.filter((b) => b.group === "대학").map((b) => b.region))].sort((a, b) => a.localeCompare(b, "ko"));

/**
 * 행사 형태 (제목에 있어야 함)
 * '연수'는 대부분 역량 교육 과정이라 제외. '페어·Edu-Fair'·'성과공유회' 포함
 */
export const EVENT_TYPE = /포럼|컨퍼런스|콘퍼런스|conference|forum|워크숍|워크샵|workshop|세미나|seminar|심포지엄|symposium|학술\s*대회|토론회|토크\s*콘서트|설명회|특강|웨비나|webinar|콜로키움|라운드\s*테이블|성과\s*공유|공유회|성과\s*발표|교류회|페어|fair|엑스포|expo|페스타|festa|페스티벌/i;

/**
 * 주제 (제목에 있어야 함) — 교육혁신·대학혁신(행정혁신 포함)과 전공설계·학사 유연화. 조직명이 아니라 내용으로 찾는다.
 * 여기 없는 주제는 화면의 "내 주제어"로 각자 추가해 찾는다(행사 형태가 있는 글은 주제가 없어도 후보로 저장).
 * 예) 에듀테크 소프트랩 성과공유회, CNU Edu-Fair, AI 시대의 대학행정, 교육혁신 특별포럼, 미래수업포럼
 * 'AI'라는 말만으로는 고르지 않는다: 수업·교육·대학·행정 혁신과 함께 나올 때만 해당
 */
// 주제어 바로 뒤에 기관명 꼬리(원·센터·본부·사업단 등)가 오면 조직명이므로 주제로 보지 않는다
// 예) 교육혁신원, 공학교육혁신센터, 대학혁신지원사업단, 교양교육원, 교수학습개발원
const ORG = "(?!\\s*(원|센터|본부|처|단|팀|실|연구소|연구원|개발원|지원센터|개발센터|혁신센터|사업단|위원회)(?![가-힣]))";
const t = (s: string) => new RegExp(s.replace(/\{ORG\}/g, ORG), "i");

export const TOPICS: { name: string; pattern: RegExp }[] = [
  { name: "수업·교수법 혁신", pattern: t("미래\\s*수업|수업\\s*(혁신|설계|사례|모델|공유)|교수법|교수\\s*학습{ORG}|교수-학습|강의\\s*혁신|교육\\s*방법|에듀\\s*테크{ORG}|edu\\s*-?\\s*tech|소프트\\s*랩|리빙\\s*랩|티칭|teaching|플립|거꾸로\\s*교실|PBL|(AI|인공\\s*지능|생성형|디지털).{0,8}(기반|활용)?\\s*(수업|교수법|교수\\s*학습|강의)") },
  { name: "교육과정 혁신", pattern: t("교육\\s*과정\\s*(혁신|개편|개발|설계|운영|포럼|세미나)|교양\\s*교육{ORG}|학사\\s*(제도|구조)|모듈형|마이크로\\s*디그리|융합\\s*(교육|전공){ORG}") },
  // 2026-12-11 추가: 학생의 전공 선택권을 넓히는 학사 유연화와 전공 설계 지원(Academic Advising)
  { name: "전공설계·학사 유연화", pattern: t("academic\\s*advising|어드바이징|아카데믹\\s*어드바이징|전공\\s*설계{ORG}|학생\\s*설계\\s*전공|자기\\s*설계\\s*전공|자율\\s*전공{ORG}|자유\\s*전공{ORG}|무\\s*전공|전공\\s*자율|전공\\s*선택\\s*(제도|권|지원|확대)|유연(한|화)?\\s*(교육\\s*과정|학사|전공)|(교육\\s*과정|학사|전공)\\s*(의\\s*)?유연|다\\s*전공\\s*(제도|활성화|지원)|연계\\s*전공{ORG}|연합\\s*전공{ORG}|학생\\s*맞춤형\\s*(교육\\s*과정|전공|학사)") },
  { name: "교육혁신·대학혁신", pattern: t("교육\\s*혁신{ORG}|대학\\s*혁신(?!\\s*지원\\s*사업\\s*단){ORG}|혁신\\s*(지원\\s*사업(?!\\s*단)|성과|사례)|미래\\s*(대학|교육|고등\\s*교육){ORG}|고등\\s*교육{ORG}|대학\\s*교육{ORG}|edu\\s*-?\\s*fair|에듀\\s*페어|edu\\s*expo|에듀\\s*엑스포|RISE|라이즈|글로컬|교육\\s*성과{ORG}|질\\s*관리|교육\\s*개발{ORG}|학생\\s*성공{ORG}|AI\\s*시대(의)?\\s*(대학|교육)|(AI|인공\\s*지능|디지털)\\s*(대전환|전환)\\s*(시대)?(의)?\\s*(대학|교육)") },
  // 대학 기관 차원의 AI·디지털 전환(AX·DX)은 대학·행정 혁신으로 본다 (AX 실무 교육 등은 SKILL_TRAINING으로 제외)
  { name: "대학행정 혁신", pattern: t("\\bAX\\b|\\bDX\\b|AI\\s*전환|디지털\\s*(전환|혁신){ORG}|대학\\s*행정|행정\\s*(혁신|효율|자동화|디지털|전환|서비스)|업무\\s*(혁신|자동화|효율)|(AI|인공\\s*지능|생성형|디지털)\\s*(기반|활용)?\\s*(행정|업무)\\s*(혁신|전환)?|행정\\s*(DX|AX)|대학\\s*(DX|AX)|스마트\\s*캠퍼스") },
];

/**
 * AI·디지털 역량 함양 교육(자격·활용 교육·실습·코딩 등)은 교육혁신 행사가 아니므로 제외 (제목 기준)
 */
export const SKILL_TRAINING = /자격(증|\s*과정|\s*취득|\s*프로그램)?|Practitioner|역량\s*(강화|함양|향상|개발|심화)\s*(교육|과정|특강|프로그램|캠프|워크숍)|리터러시\s*(교육|특강|과정)|코딩|프로그래밍|바이브|부트\s*캠프|실습|활용\s*(교육|특강|과정|실무|방법|법)|실무\s*(교육|특강|과정)|실전\s*(전략|활용)|데이터\s*(분석|활용)|프롬프트|ChatGPT|챗\s*GPT|SAP|ERP|AWS|클라우드|파이썬|python|아카데미|교육생|수강생|양성\s*과정/i;

/**
 * 행사가 아닌 게시물은 제외
 * - 채용·장학·학사 행정
 * - 뉴스레터·웹진 배포, 이미 끝난 행사 결과 보도(성료·개최했다), 영상 업로드, 진행요원·서포터즈 모집
 */
export const EXCLUDE = /창업|데모\s*데이|뉴스\s*레터|웹진|소식지|배포|성료|개최했다|성황리|진행\s*요원|서포터즈|모니터링단|영상\s*(업로드|공개)|다시\s*보기|채용|조교\s*모집|근로\s*장학|장학(금|생)|등록금|입찰|구입|생활관|기숙사|수강\s*신청|졸업\s*(사정|요건|일정)|휴학|복학|재입학|편입|입학\s*전형|학생증|만족도\s*조사|설문\s*조사|결과\s*(발표|안내)|선정\s*결과|수상자|시험\s*감독|정기\s*점검|장비\s*교체|개인정보/;

/** 학생 대상 프로그램(학습법·진로·취업·어학 등)은 교직원 대상 교육혁신 행사가 아니므로 제외 */
export const STUDENT_ONLY = /학습법|비교과|예비\s*(교원|교사)|대학생을\s*위한|대학원생을\s*위한|학생\s*(모집|대상)|참여\s*학생|연수생|진로|취업|어학|영어\s*특강|외국어|시민\s*특강|마음\s*챙김|계절\s*학기|기초\s*학력|학습\s*공동체|학습\s*코칭|러닝\s*챌린지|대학\s*생활/;

/**
 * 교수학습센터가 소속 교원을 위해 정기적으로 여는 교수법 워크숍·특강·연수 (제목 기준)
 * 대부분 학내 교원 대상이므로, 본문에 외부 공개 근거가 있을 때만 포함한다.
 * (포럼·컨퍼런스·심포지엄·성과공유회·페어 같은 대외 행사는 이 규칙에 해당하지 않음)
 */
export const ROUTINE_FD = /교수법\s*(워크숍|워크샵|특강|연수|세미나|강좌|프로그램)|(교수|강의|수업)\s*(역량|설계|혁신|컨설팅)\s*(워크숍|워크샵|특강|연수)|교수\s*학습.{0,15}(워크숍|워크샵|특강|조찬|포럼\s*운영)|신임\s*교원|교원\s*연수|티칭\s*(워크숍|클리닉)/;

/**
 * 학내 구성원을 위한 시상·기념·의례성 행사 (제목 기준)
 * 본문에 외부 공개 근거가 없으면 제외한다.
 */
export const CEREMONY = /시상식|시상|수여식|수상|포상|표창|기념식|기념\s*행사|개교\s*기념|창립\s*기념|퇴임|정년|취임식|임명식|위촉식|발대식|출범식|감사와\s*성원|성원의\s*밤|송년|신년|시무식|종무식|하례|체육\s*대회|한마당|축제|입학식|졸업식|학위\s*수여|교육상|우수\s*(교원|강의|교수)\s*(시상|선정|포상)|감사패|공로패/;

/** 외부 공개 신호와 학내 한정 신호 (상세 본문에서 찾음) */
export const OPEN_SIGNS = /외부\s*(인|참가|참석|공개|교원|연구자)|타\s*대학|타\s*교|타\s*기관|누구나|일반인|일반\s*시민|시민\s*누구나|관심\s*있는\s*(분|교직원|교원|연구자|교수)|전국\s*(대학|교원|교수|교직원)|대학\s*(관계자|교직원\s*누구나)|교육\s*관계자|유관\s*기관|외부\s*공개|공개\s*(강연|세미나|포럼|행사|특강)|온라인\s*(생중계|중계)|유튜브\s*(생중계|라이브)|협의회\s*(회원|소속)|회원교|학회\s*회원|사전\s*등록/;
// "○○대학교 전임교원"처럼 특정 대학 소속으로 대상을 한정한 표현도 학내 한정으로 본다
// (참가비·등록비는 공개 여부와 무관: 소속 교원의 외부 연수비를 지원하는 공지에도 나온다)
export const CLOSED_SIGNS = /[가-힣]{2,10}대학교\s*(소속\s*)?(전임\s*)?(교원|교수|교직원|직원|재학생|학생|구성원)|본교\s*(교원|교수|직원|재학생|학생|구성원|교직원|소속)|재학생\s*(대상|만|한정)|소속\s*(교원|교수|학생|구성원|교직원)\s*(대상|만)?|학내\s*구성원|교내\s*구성원|신임\s*교원|본교생|학부생\s*대상|대학원생\s*대상|우리\s*대학\s*(교원|구성원|학생)/;
