/**
 * 법령 빠른 검색 목록과 업무 주제 → 관련 법령 매핑 (기획서 10-5, 10-6)
 * 법령명은 기획서 초기 목록이며, 국가법령정보 Open API 연결 후 실제 명칭·현행 여부를 검증한다.
 */
export type LawKind = "법률" | "대통령령" | "행정규칙";
export interface LawEntry { name: string; kind: LawKind }

export const QUICK_LAWS: LawEntry[] = [
  { name: "교육기본법", kind: "법률" },
  { name: "고등교육법", kind: "법률" },
  { name: "고등교육법 시행령", kind: "대통령령" },
  { name: "한국방송통신대학교 설립 및 운영에 관한 법률", kind: "법률" },
  { name: "평생교육법", kind: "법률" },
  { name: "평생교육법 시행령", kind: "대통령령" },
  { name: "학점인정 등에 관한 법률", kind: "법률" },
  { name: "국립대학의 회계 설치 및 재정 운영에 관한 법률", kind: "법률" },
  { name: "국가연구개발혁신법", kind: "법률" },
  { name: "국가연구개발혁신법 시행령", kind: "대통령령" },
  { name: "국가연구개발사업 연구개발비 사용 기준", kind: "행정규칙" },
  { name: "국가를 당사자로 하는 계약에 관한 법률", kind: "법률" },
  { name: "국가공무원법", kind: "법률" },
  { name: "공무원 여비 규정", kind: "대통령령" },
  { name: "근로기준법", kind: "법률" },
  { name: "개인정보 보호법", kind: "법률" },
  { name: "저작권법", kind: "법률" },
  { name: "공공기관의 정보공개에 관한 법률", kind: "법률" },
  { name: "부정청탁 및 금품등 수수의 금지에 관한 법률", kind: "법률" },
];

export const TOPIC_MAP: { pattern: RegExp; laws: string[] }[] = [
  { pattern: /마이크로디그리|단기과정|나노디그리/, laws: ["고등교육법", "고등교육법 시행령", "학점인정 등에 관한 법률", "평생교육법"] },
  { pattern: /성인학습|재직자|평생/, laws: ["평생교육법", "평생교육법 시행령", "고등교육법", "학점인정 등에 관한 법률"] },
  { pattern: /비학위/, laws: ["평생교육법", "고등교육법 시행령"] },
  { pattern: /학점/, laws: ["고등교육법", "고등교육법 시행령", "학점인정 등에 관한 법률"] },
  { pattern: /교육과정|학사|원격|방송통신|사이버/, laws: ["고등교육법", "고등교육법 시행령", "한국방송통신대학교 설립 및 운영에 관한 법률"] },
  { pattern: /연구비|연구개발|R&D|과제/, laws: ["국가연구개발혁신법", "국가연구개발혁신법 시행령", "국가연구개발사업 연구개발비 사용 기준"] },
  { pattern: /구독료|생성형|소프트웨어/, laws: ["국가연구개발사업 연구개발비 사용 기준", "국가를 당사자로 하는 계약에 관한 법률"] },
  { pattern: /출장|여비/, laws: ["공무원 여비 규정", "국가공무원법"] },
  { pattern: /회계|재정|예산/, laws: ["국립대학의 회계 설치 및 재정 운영에 관한 법률", "국가를 당사자로 하는 계약에 관한 법률"] },
  { pattern: /계약|구매|입찰/, laws: ["국가를 당사자로 하는 계약에 관한 법률"] },
  { pattern: /개인정보/, laws: ["개인정보 보호법"] },
  { pattern: /저작권|콘텐츠|강의자료/, laws: ["저작권법"] },
  { pattern: /정보공개/, laws: ["공공기관의 정보공개에 관한 법률"] },
  { pattern: /청탁|금품|강의료|사례금/, laws: ["부정청탁 및 금품등 수수의 금지에 관한 법률"] },
  { pattern: /근로|조교|계약직/, laws: ["근로기준법"] },
  { pattern: /공무원|복무|겸직/, laws: ["국가공무원법"] },
];

export const WORK_TOPICS = ["마이크로디그리", "성인학습자", "비학위과정", "학점 인정", "교육과정 운영", "연구비 집행", "생성형 AI 구독료", "국외출장", "공무원 여비", "대학 회계", "개인정보 보호", "저작권"];

export const OTHER_SOURCES = [
  // 2026-12-10 확인: 종합법률정보(glaw.scourt.go.kr)는 폐쇄되어 사법정보공개포털로 통합(판례·판결서·규칙/예규/선례 통합검색)
  { type: "판례·판결서", org: "대한민국 법원 사법정보공개포털", url: "https://portal.scourt.go.kr/pgp/index.on" },
  { type: "헌법재판소 결정례", org: "헌법재판소 판례검색", url: "https://isearch.ccourt.go.kr/search.do?category=99" },
  { type: "법령해석례", org: "법제처 법령해석", url: "https://www.moleg.go.kr/menu.es?mid=a10106010000" },
  { type: "행정규칙·고시", org: "국가법령정보센터 현행행정규칙", url: "https://www.law.go.kr/admRulSc.do?menuId=5&subMenuId=41&tabMenuId=183" },
  { type: "감사원 사전컨설팅", org: "감사원 사전컨설팅 처리사례", url: "https://www.bai.go.kr/proactive/consult/bbs/listBoardArticles.do?mdex=proactive033&bbsId=BBSMSTR_100000000062" },
  { type: "관보", org: "대한민국 전자관보", url: "https://gwanbo.go.kr/" },
  { type: "교육부 훈령·지침", org: "교육부 소관법령정보", url: "https://www.moe.go.kr/sub/infoRenew.do?m=040402&page=040402&s=moe" },
  { type: "연구재단 사업관리 규정", org: "한국연구재단 사업자료실", url: "https://www.nrf.re.kr/page/69?menuNo=69" },
];

export function mapTopic(q: string): { law: LawEntry; why: string }[] {
  const qn = q.replace(/\s/g, "");
  if (!qn) return [];
  const out: { law: LawEntry; why: string }[] = [];
  for (const l of QUICK_LAWS) if (l.name.replace(/\s/g, "").includes(qn)) out.push({ law: l, why: "법령명 일치" });
  for (const t of TOPIC_MAP) {
    const m = q.match(t.pattern);
    if (!m) continue;
    for (const n of t.laws) {
      if (out.some((x) => x.law.name === n)) continue;
      const law = QUICK_LAWS.find((z) => z.name === n);
      if (law) out.push({ law, why: `업무 주제 “${m[0]}” 매핑` });
    }
  }
  return out;
}
