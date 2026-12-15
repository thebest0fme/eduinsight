import { describe, expect, it } from "vitest";

process.env.DATABASE_PATH = ":memory:";
const { parseBoard, cleanTitle, findEventDate, firstLine } = await import("@/server/collectors/univBoard");
const { classifyEvent, coreBody, keepEvent, RULES_VERSION, titleKey, matchesKeyword } = await import("@/lib/engine/events");
const { decodeBody } = await import("@/server/scrape");
const { dedupeEvents } = await import("@/lib/engine/events");
const { findOrg } = await import("@/config/univEvents");
const { parseRss, newsToEvent, rssDate } = await import("@/server/collectors/univNews");

/** 2026-12-10 실제 대학 게시판에서 확인한 구조를 줄여 옮긴 것 */
describe("대학 게시판 범용 파서", () => {
  it("링크 주소 안에 '>'가 있어도 제목·상세 주소를 읽음 (경북대 구조)", () => {
    const html = `<table><tbody><tr><td class="num">42</td><td class="subject">
<a href="/wbbs/wbbs/bbs/btin/viewBtin.action?btin.doc_no=1338958&btin.page=/>&btin.search_type=&menu_idx=73" onclick="doRead('1338958');return false;">
[박물관]KNU 뮤지엄 하루 대학생 교육기획단 모집<span><img alt='새글' /></span></a></td>
<td class="writer">황호성</td><td class="date">2026/12/10</td><td class="hit">19</td></tr></tbody></table>`;
    const rows = parseBoard(html, "https://www.knu.ac.kr/wbbs/wbbs/bbs/btin/list.action?bbs_cde=11");
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe("[박물관]KNU 뮤지엄 하루 대학생 교육기획단 모집");
    expect(rows[0].date).toBe("2026-12-10");
    expect(rows[0].hasDetail).toBe(true);
    expect(rows[0].url).toContain("viewBtin.action?btin.doc_no=1338958");
  });
  it("자바스크립트 링크는 게시판 주소로 대체하고 상세 없음 표시", () => {
    const html = `<ul><li><a href="javascript:fnView('1')">교수법 워크숍 개최 안내</a><span>2026.12.01</span></li></ul>`;
    const [r] = parseBoard(html, "https://example.ac.kr/board");
    expect(r.url).toBe("https://example.ac.kr/board");
    expect(r.hasDetail).toBe(false);
  });
  it("바닥글 목록(개인정보처리방침 등)은 무시", () => {
    const html = `<ul><li><a href="/p">개인정보처리 방침(시행일자 : 2026.04.10)</a> 2026-04-10</li></ul>`;
    expect(parseBoard(html, "https://example.ac.kr/")).toEqual([]);
  });
  it("카드형 목록: 링크 안 요약 대신 첫 줄을 제목으로, 상태·기간 접두어 제거 (실제 사례)", () => {
    const html = `<ul><li><a href="/v/1"><span>안내</span><strong>「2026 POSTECH AX 성과공유회」 개최 안내</strong><p>POSTECH의 AX 추진 성과와 다음 계획을 함께 나누는 성과공유회를 개최합니다.</p></a><span>2026.12.21</span></li></ul>`;
    expect(parseBoard(html, "https://postech.ac.kr/")[0].title).toBe("「2026 POSTECH AX 성과공유회」 개최 안내");
    expect(cleanTitle("2026-12-02(Wed) 09:00 ~ 2026-12-15(Tue) 23:30 2026-14차 [심화] 교수법 워크숍(LMS)").title).toBe("2026-14차 [심화] 교수법 워크숍(LMS)");
    expect(cleanTitle("접수중 2026-14차 교수법 워크숍").title).toBe("2026-14차 교수법 워크숍");
    expect(cleanTitle("안내 안내 「2026 POSTECH AX 성과공유회」").title).toBe("「2026 POSTECH AX 성과공유회」");
  });
  it("짧은 제목도 제목으로 인식", () => {
    expect(firstLine("교육혁신 포럼\n2026.12.01")).toBe("교육혁신 포럼");
  });
  it("제목 끝의 게시일·조회수·표시 문구 제거", () => {
    expect(cleanTitle("공지 2026년 수도권교양교육협의회 학술세미나 안내! 2026.09.28. 조회 1288")).toEqual({ title: "2026년 수도권교양교육협의회 학술세미나 안내!", date: "2026-09-28" });
    expect(cleanTitle("[일반] 2027학년도 재입학 전형 안내 신규게시글 Attachment").title).toBe("[일반] 2027학년도 재입학 전형 안내");
  });
  it("본문의 '일시' 항목에서 행사일", () => {
    expect(findEventDate("□ 주제: AI 수업 설계\n□ 일시: 2026. 12. 22.(화) 14:00\n□ 장소: 대학본부")).toBe("2026-12-22");
  });
  it("EUC-KR 페이지 읽기", () => {
    const euc = Buffer.from([0xb1, 0xb3, 0xbc, 0xf6, 0xb9, 0xfd]); // "교수법" (EUC-KR)
    expect(decodeBody(Buffer.concat([Buffer.from('<meta charset="euc-kr">'), euc]), "text/html")).toContain("교수법");
  });
});

describe("행사 분류 규칙", () => {
  it("사용자가 예로 든 교육혁신·대학혁신 행사는 모두 대상", () => {
    const cases: [string, string][] = [
      ["한림대 에듀테크소프트랩 성과공유회", "수업·교수법 혁신"],
      ["2026 CNU Edu-Fair 개최", "교육혁신·대학혁신"],
      ["AI 시대의 대학행정 세미나", "대학행정 혁신"],
      ["교육혁신 특별포럼 개최 안내", "교육혁신·대학혁신"],
      ["제3회 미래수업포럼", "수업·교수법 혁신"],
    ];
    for (const [title, topic] of cases) {
      const c = classifyEvent(title);
      expect(c.relevant, title).toBe(true);
      expect(c.topics, title).toContain(topic);
    }
  });
  it("행정혁신·교육과정 혁신 주제", () => {
    expect(classifyEvent("생성형 AI 기반 행정 혁신 세미나").topics).toContain("대학행정 혁신");
    expect(classifyEvent("교양교육 혁신 포럼").topics).toEqual(expect.arrayContaining(["교육과정 혁신", "교육혁신·대학혁신"]));
  });
  it("AI 역량 함양 교육은 제외 (실제 수집 사례)", () => {
    for (const t of [
      "특강공지 2026학년도 2학기 AWS AI Practitioner 인공지능 자격 프로그램 안내",
      "AI시대 보유 데이터를 AI 혁신 성과로 연결하는 실전 전략 세미나",
      "[1-2월] '인공지능, 에듀테크 활용 교육' 외부 연수 참여 교원 모집",
      "생성형 AI 활용 역량 강화 워크숍",
      "부서행사 [삼육대학교 교육혁신원] AWS 특강 안내",
    ]) expect(classifyEvent(t).relevant, t).toBe(false);
  });
  it("조직명(○○원·센터·사업단)은 주제로 보지 않음 (실제 수집 사례)", () => {
    expect(classifyEvent("부서행사 [교육혁신원] 이벤트 페스타 안내").topics).toEqual([]);
    expect(classifyEvent("[교양교육원] 제1회 SU 글마루 페스티벌 참가자 모집 안내").topics).toEqual([]);
    expect(classifyEvent("[공학교육혁신센터] 겨울 페스타").topics).toEqual([]);
    expect(classifyEvent("[대학혁신지원사업단] 학생 경험 수기 포럼").topics).toEqual([]);
    // 협의회가 다루는 주제 자체(교양교육)는 주제로 봄
    expect(classifyEvent("2026년 수도권교양교육협의회 학술세미나 안내!").relevant).toBe(true);
    expect(classifyEvent("교육혁신 특별포럼").relevant).toBe(true);
  });
  it("에듀테크 페스타 같은 축제형 행사도 행사 형태로 인식 (삼육대 실제 사례)", () => {
    expect(classifyEvent("2026 에듀테크 페스타(EduTech Festa) 행사 안내").relevant).toBe(true);
  });
  it("전국 수집에서 발견한 비행사 게시물 제외 (실제 사례)", () => {
    for (const t of [
      "[성과 공유] [상지대학교] 2026년 대학혁신지원사업 뉴스레터 제1호 배포",
      "제2회 HAI 교육혁신 포럼 성료",
      "2026년 특성화지방대학(글로컬대학) 성과공유회 진행요원 모집",
      "[교수학습개발원] 2026학년도 제1차 'Teaching & Research Forum' 영상 업로드 및 시청 안내",
      "(~11/30) 예비교원을 위한 AI융합교육워크숍 with Google 신청 안내",
    ]) expect(classifyEvent(t).relevant, t).toBe(false);
  });
  it("정기 교수법 워크숍·특강은 외부 공개 근거가 있을 때만", () => {
    expect(classifyEvent("2026학년도 수업혁신 워크숍(동계) 실시 안내").relevant).toBe(false);
    expect(classifyEvent("2026-14차 [심화] 교수법 워크숍(AI 활용 능동적 수업 설계)").relevant).toBe(false);
    expect(classifyEvent("2026학년도 수업혁신 워크숍(동계) 실시 안내", "대상: 타 대학 교수 누구나 참여 가능").relevant).toBe(true);
    // 대외 행사(포럼·성과공유회)는 근거가 없어도 '확인 필요'로 남음
    const forum = classifyEvent("2026 POSTECH AX 성과공유회 개최 안내");
    expect(forum.relevant).toBe(true);
    expect(forum.openness).toBe("확인 필요");
  });
  it("'AI'라는 말만으로는 대상이 아님", () => {
    expect(classifyEvent("AI 특강").relevant).toBe(false);
    expect(classifyEvent("인공지능 포럼").relevant).toBe(false);
    expect(classifyEvent("AI 시대의 대학교육 포럼").relevant).toBe(true);
  });
  it("학생 대상 프로그램·채용 공지는 제외 (실제 사례)", () => {
    expect(classifyEvent("[교수학습센터] 2026-2 학습법 특강 \"바이브 코딩부터 AI 에이전트까지: 대학생을 위한 실전\"").relevant).toBe(false);
    expect(classifyEvent("2026 진로·취업 박람회").relevant).toBe(false);
    expect(classifyEvent("2027-1학기 교육연구조교 모집 안내(AI 교육 세미나)").relevant).toBe(false);
  });
  it("행사 형태가 없으면 제외", () => {
    expect(classifyEvent("2027학년도 교수프로그램 요구조사 안내").relevant).toBe(false);
  });
  it("외부 공개는 본문 근거가 있을 때만", () => {
    expect(classifyEvent("AI 교육 포럼", "대상: 타 대학 교직원 및 관심 있는 교수 누구나").openness).toBe("외부 공개");
    expect(classifyEvent("AI 교육 포럼", "대상: 본교 교원").openness).toBe("학내 대상");
    expect(classifyEvent("AI 교육 포럼", "장소: 본관 대회의실").openness).toBe("확인 필요");
    expect(classifyEvent("AI 교육 포럼", "본교 교원 및 타 대학 교원 누구나").openness).toBe("확인 필요");
  });
  it("대상이 그 학교 구성원으로 한정되면 제외, 참가비는 공개 근거 아님 (세종대 실제 사례)", () => {
    const c = classifyEvent("교수법 혁신 포럼 <동계 KACTL 교수법 연수과정>", "2. 대상자 : 세종대학교 전임교원\n3. 지원 내용: 참가비 전액");
    expect(c.openness).toBe("학내 대상");
    expect(c.relevant).toBe(false);
    expect(c.excluded).toContain("학내 구성원 대상");
    const open = classifyEvent("AI 수업 설계 워크숍", "대상: 타 대학 교직원 누구나");
    expect(open.openness).toBe("외부 공개");
    expect(open.relevant).toBe(true);
  });
  it("학내 시상·기념 행사는 외부 공개 근거가 없으면 제외", () => {
    expect(classifyEvent("2026 교육혁신 성과공유회 및 우수 교원 시상식").relevant).toBe(false);
    expect(classifyEvent("교육혁신 성과공유회 및 시상식", "대상: 타 대학 교직원 누구나 참여 가능").relevant).toBe(true);
    expect(classifyEvent("2026 강원대학교 감사와 성원의 밤").relevant).toBe(false);
  });
  it("저장된 이전 수집분에도 같은 기준 적용", () => {
    const v = RULES_VERSION;
    expect(keepEvent({ title: "교수법 혁신 포럼", openness: "학내 대상", openEvidence: [], rulesVersion: v })).toBe(false);
    expect(keepEvent({ title: "AWS AI Practitioner 자격 특강", openness: "확인 필요", openEvidence: [], rulesVersion: v })).toBe(false);
    expect(keepEvent({ title: "교육혁신 특별포럼", openness: "확인 필요", openEvidence: [], rulesVersion: v })).toBe(true);
    // 이전 규칙으로 저장된 행사는 다시 읽기 전까지 표시하지 않음
    expect(keepEvent({ title: "교육혁신 특별포럼", openness: "확인 필요", openEvidence: [] })).toBe(false);
  });
  it("제목이 '최근 게시물' 목록에 먼저 나와도 글 머리 뒤 본문을 씀", () => {
    const page = "최근 게시물\nAI 교육 포럼 개최 안내\n아웃바운드 교환학생 의견 조사 누구나 참여\n본문 시작\nAI 교육 포럼 개최 안내\n대상: 본교 교원 및 직원 대상으로 운영합니다";
    const core = coreBody(page, "AI 교육 포럼 개최 안내");
    expect(core).toContain("본교 교원");
    expect(core).not.toContain("아웃바운드");
  });
  it("본문 핵심부: 메뉴·바닥글 제외", () => {
    const page = "교육과정\n교수법\n공지사항\nAI 교육 포럼 개최 안내\n대상: 타 대학 교직원 누구나 참여 가능합니다\nCopyright 2026 대학교 타 기관 무단 전재 금지";
    const core = coreBody(page, "AI 교육 포럼 개최 안내");
    expect(core).toContain("타 대학 교직원");
    expect(core).not.toContain("Copyright");
    expect(core).not.toMatch(/^교육과정/);
  });
  it("본문에서 제목을 못 찾으면 본문 판단을 하지 않음(메뉴 오인 방지, 실제 사례)", () => {
    const page = "아웃바운드 교환학생 프로그램 안내 및 누구나 참여 가능한 행사 소개\n학사 일정 안내";
    expect(coreBody(page, "「12월 월간세미나 : IoT & AI 분야 전문가 초청 특강」")).toBe("");
  });
  it("&amp;·괄호 차이가 있어도 제목을 찾음", () => {
    const page = "메뉴\n「12월 월간세미나 : IoT &amp; AI 분야 전문가 초청 특강」\n대상: 관심 있는 교수 누구나 참여 가능";
    expect(coreBody(page, "「12월 월간세미나 : IoT & AI 분야 전문가 초청 특강」")).toContain("누구나");
  });
  it("'개최 안내' 같은 꼬리말만 다른 같은 행사는 같은 키 (동명대·인하대 실제 사례)", () => {
    expect(titleKey("[대학혁신단] 2026년 대학혁신지원사업 성과공유회 개최 안내")).toBe(titleKey("[대학혁신단] 「2026년 대학혁신지원사업 성과공유회」 개최"));
    expect(titleKey("[인하대학교] 2026 인하 교양교육 심포지엄")).toBe(titleKey("[인하대학교] 2026 인하 교양교육 심포지엄 개최 안내"));
  });
  it("창업 관련 성과공유는 교육혁신 행사가 아님", () => {
    expect(classifyEvent("우리 대학 창업보육센터, AX 특화 BI 성과공유회·IR 데모데이 개최").relevant).toBe(false);
  });
  it("번호·말머리만 다른 같은 글은 같은 키", () => {
    expect(titleKey("공지 2026년 수도권교양교육협의회 학술세미나 안내!")).toBe(titleKey("196 2026년 수도권교양교육협의회 학술세미나 안내!"));
  });
});

describe("전공설계·학사 유연화 주제와 내 주제어 (2026-12-11)", () => {
  it("서울대 전공설계지원센터 Academic Advising Forum은 대상 (실제 사례)", () => {
    const c = classifyEvent("제3회 Academic Advising Forum 개최 안내");
    expect(c.relevant).toBe(true);
    expect(c.topics).toContain("전공설계·학사 유연화");
  });
  it("사용자가 예로 든 주제의 행사", () => {
    for (const t of ["유연한 교육과정 운영 포럼", "교육과정 유연화 세미나", "융합교육 성과공유회", "자율전공 운영 사례 워크숍", "학생설계전공 활성화 세미나", "무전공 입학 확대에 따른 학사제도 포럼"]) {
      expect(classifyEvent(t).relevant, t).toBe(true);
    }
  });
  it("조직명(전공설계지원센터)·학생 대상 프로그램은 여전히 제외", () => {
    expect(classifyEvent("전공설계지원센터 포럼").topics).not.toContain("전공설계·학사 유연화");
    expect(classifyEvent("[2026-1 전공설계간담회] 꼬리에 꼬리를 무는 전공과 진로 이야기").relevant).toBe(false);
  });
  it("기본 주제가 없는 행사는 후보로만 남김", () => {
    const e = { title: "원격교육 활성화 세미나", openness: "확인 필요" as const, openEvidence: [], rulesVersion: RULES_VERSION };
    expect(keepEvent(e)).toBe(false);
    expect(keepEvent(e, true)).toBe(true);
    // 행사 형태가 없거나 제외 대상이면 후보도 아님
    expect(keepEvent({ ...e, title: "원격교육 활성화 계획 안내" }, true)).toBe(false);
    expect(keepEvent({ ...e, title: "원격교육 세미나 진행요원 모집" }, true)).toBe(false);
  });
  it("내 주제어: 띄어쓰기·대소문자·끝말 차이 무시, 여러 단어는 모두 포함", () => {
    expect(matchesKeyword("제3회 Academic Advising Forum", "academic advising")).toBe(true);
    expect(matchesKeyword("교육과정 유연화 세미나", "유연한 교육과정")).toBe(true);
    expect(matchesKeyword("융합 교육 성과공유회", "융합교육")).toBe(true);
    expect(matchesKeyword("교육과정 개편 세미나", "유연한 교육과정")).toBe(false);
    expect(matchesKeyword("아무 제목", " ")).toBe(false);
  });
  it("협의체가 '○○대학교 ○○센터' 머리를 붙여 옮겨 실은 글은 같은 행사 (대교협 실제 사례)", () => {
    expect(titleKey("서울대학교 전공설계지원센터 제3회 Academic Advising Forum 개최")).toBe(titleKey("제3회 Academic Advising Forum 개최 안내"));
  });
  it("onclick(go_board_view)으로만 열리는 워드프레스 게시판의 상세 주소 (서울대 전공설계지원센터 구조)", () => {
    const html = `<ul><li><div><span class='no'>38</span><div class='subject'>
<a href='#none' onclick="go_board_view('7807');"><strong>제3회 Academic Advising Forum 개최 안내
</strong></a></div><span class='writer'>관리자</span><span class='date'>2026-11-24</span></div></li></ul>`;
    const [r] = parseBoard(html, "https://advising.snu.ac.kr/category/board_3_GN_44WyCJtw_20201202131822/");
    expect(r.title).toBe("제3회 Academic Advising Forum 개최 안내");
    expect(r.url).toBe("https://advising.snu.ac.kr/7807/");
    expect(r.hasDetail).toBe(true);
  });
});

describe("언론 보도로 행사 보완 (2026-12-11)", () => {
  const feed = { name: "한국대학신문", url: "https://news.unn.net/rss/allArticle.xml", home: "https://news.unn.net/" };
  it("RSS 항목 읽기 (CDATA·두 가지 날짜 형식)", () => {
    const xml = `<rss><channel><title>한국대학신문</title><item><title><![CDATA[우송대, ‘The 살펴드림’ 성과공유회 개최]]></title><link>https://news.unn.net/news/articleView.html?idxno=1</link><description><![CDATA[<p>우송대학교는 12월 18일 성과공유회를 연다.</p>]]></description><pubDate>2026-12-11 10:00:00</pubDate></item>
<item><title>교수 칼럼</title><link>https://news.unn.net/news/articleView.html?idxno=2</link><pubDate>Thu, 10 Dec 2026 23:30:00 +0000</pubDate></item></channel></rss>`;
    const items = parseRss(xml);
    expect(items).toHaveLength(2);
    expect(items[0].title).toBe("우송대, ‘The 살펴드림’ 성과공유회 개최");
    expect(items[0].desc).toBe("우송대학교는 12월 18일 성과공유회를 연다.");
    expect(items[1].date).toBe("2026-12-11"); // UTC 23:30 → 한국 날짜
    expect(rssDate("2026-12-11 10:00:00")).toBe("2026-12-11");
  });
  it("보도 제목·요약에서 기관 찾기 (줄임말·영문, 다른 이름의 일부는 제외)", () => {
    expect(findOrg("서울대 전공설계지원센터, ‘대학교육 혁신’ 새로운 방향 제시")?.name).toBe("서울대학교");
    expect(findOrg("가톨릭대, 전공자율선택제 확대")?.name).toBe("가톨릭대학교");
    expect(findOrg("대구가톨릭대, 교육혁신 포럼")?.name).toBe("대구가톨릭대학교");
    expect(findOrg("KAIST, 미래교육 심포지엄")?.name).toBe("한국과학기술원");
    expect(findOrg("대교협, 대학 총장 세미나 개최")?.name).toBe("한국대학교육협의회");
    expect(findOrg("서울대공원 겨울 축제")).toBeNull();
  });
  it("행사 보도는 행사로, 기관을 모르거나 행사가 아니면 버림. 공개 여부는 항상 확인 필요", () => {
    const e = newsToEvent({ title: "서울대, 제3회 Academic Advising Forum 개최", link: "https://news.unn.net/a/1", date: "2026-12-10", desc: "서울대학교 교수와 직원이 참여하는 포럼이 12월 16일 열린다" }, feed);
    expect(e?.univ).toBe("서울대학교");
    expect(e?.source).toBe("news");
    expect(e?.topics).toContain("전공설계·학사 유연화");
    expect(e?.openness).toBe("확인 필요");
    // 제목의 주체가 목록에 없는 단체면 요약에 나온 다른 기관이 아니라 그 단체로 (실제 사례)
    const t = newsToEvent({ title: "한국전문대학교양교육협의회 '2026년 하반기 세미나' 개최… \"교양교육은 AI 시대 더 중요\"", link: "https://news.unn.net/a/4", date: "2026-12-11", desc: "한국교양기초교육원 관계자도 참석했다" }, feed);
    expect(t?.univ).toBe("한국전문대학교양교육협의회");
    expect(newsToEvent({ title: "교육혁신 포럼 개최", link: "https://news.unn.net/a/2", date: "2026-12-10", desc: "" }, feed)).toBeNull();
    expect(newsToEvent({ title: "서울대, 신임 총장 선출", link: "https://news.unn.net/a/3", date: "2026-12-10", desc: "" }, feed)).toBeNull();
  });
  it("같은 행사는 게시판 원문을 남기고, 원문에 없는 행사일은 보도에서 가져옴", () => {
    const board: { univ: string; group: string; source: "board" | "news"; title: string; postedAt: string; eventDate?: string } = { univ: "서울대학교", group: "대학", source: "board", title: "제3회 Academic Advising Forum 개최 안내", postedAt: "2026-11-24" };
    const news = { univ: "서울대학교", group: "대학", source: "news" as const, title: "서울대, 제3회 Academic Advising Forum 개최", postedAt: "2026-12-01", eventDate: "2026-12-16" };
    const other = { univ: "연세대학교", group: "대학", source: "news" as const, title: "연세대, 제3회 Academic Advising Forum 개최", postedAt: "2026-12-01" };
    const out = dedupeEvents<typeof board>([news, board, other]);
    expect(out).toHaveLength(2);
    expect(out[0].source).toBe("board");
    expect(out[0].eventDate).toBe("2026-12-16");
  });
});

describe("부산대 미래수업포럼 누락 대응 (2026-12-15)", () => {
  it("교수학습지원센터 공지 제목은 대상 (실제 사례)", () => {
    const c = classifyEvent("12/15(화) 2026학년도 미래수업포럼 개최 안내");
    expect(c.relevant).toBe(true);
    expect(c.topics).toContain("수업·교수법 혁신");
  });
  it("본문이 포스터뿐이면 제목의 날짜를 행사일로 (연도는 게시일 기준)", async () => {
    const { titleEventDate } = await import("@/server/collectors/univBoard");
    expect(titleEventDate("12/15(화) 2026학년도 미래수업포럼 개최 안내", "2026-12-02")).toBe("2026-12-15");
    expect(titleEventDate("[1.14(수)] 교수법 혁신 포럼", "2026-12-20")).toBe("2027-01-14");
    expect(titleEventDate("12월 16일(수) 교육혁신 세미나", "2026-12-01")).toBe("2026-12-16");
    expect(titleEventDate("교육혁신 포럼 2026.12.18 개최", "2026-12-01")).toBe("2026-12-18");
    // 요일·괄호 표시가 없는 숫자는 날짜로 보지 않음
    expect(titleEventDate("AI 1.5 시대의 대학 교육혁신 포럼", "2026-12-01")).toBeNull();
    expect(titleEventDate("제3회 교육혁신 포럼", "2026-12-01")).toBeNull();
  });
});
