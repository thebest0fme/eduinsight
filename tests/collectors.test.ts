import { describe, expect, it } from "vitest";

process.env.DATABASE_PATH = ":memory:";
const { parseRobots, robotsAllows, htmlToText } = await import("@/server/scrape");
const { parseMoeList, parseMoeDetail, moeViewUrl } = await import("@/server/collectors/moe");
const { parseIrisList, parseIrisDetail, extractSections, toAnnouncement } = await import("@/server/collectors/iris");
const { classify } = await import("@/lib/engine/classify");

/** 아래 HTML·JSON은 2026-12-09에 실제 페이지에서 확인한 구조를 줄여 옮긴 것 */
const MOE_ROBOTS = "User-agent: *\nDisallow: /search\nDisallow: /search/\nDisallow: /*fileDown\nDisallow: /sn3hcv/\nDisallow: /upload/synap/";
const NRF_ROBOTS = "User-agent: *\nDisallow: /\nAllow: /$";

describe("robots.txt 준수", () => {
  const moe = parseRobots(MOE_ROBOTS);
  it("교육부 게시판 목록·상세는 허용", () => {
    expect(robotsAllows(moe, "/boardCnts/listRenew.do?boardID=294&page=1")).toBe(true);
    expect(robotsAllows(moe, "/boardCnts/viewRenew.do?boardID=294&boardSeq=1")).toBe(true);
  });
  it("교육부 첨부 다운로드·검색은 금지", () => {
    expect(robotsAllows(moe, "/boardCnts/fileDown.do?fileSeq=abc")).toBe(false);
    expect(robotsAllows(moe, "/search/x")).toBe(false);
  });
  it("한국연구재단은 첫 화면 외 전부 금지", () => {
    const nrf = parseRobots(NRF_ROBOTS);
    expect(robotsAllows(nrf, "/")).toBe(true);
    expect(robotsAllows(nrf, "/biz/notice/view?postNo=1")).toBe(false);
  });
  it("다른 User-agent 그룹 규칙은 적용하지 않음", () => {
    const r = parseRobots("User-agent: Googlebot\nDisallow: /a\n\nUser-agent: *\nAllow: /");
    expect(robotsAllows(r, "/a")).toBe(true);
  });
});

const MOE_LIST = `<table><tbody>
<tr><td class="no">9141</td><td class="title left"><a href="#" onclick="javascript:goView('294', '108042', '0', null, 'W', '1', 'N', '');" title="2027년 첨단산업 특성화대학 재정지원 사업 공고 안내">2027년 첨단산업 특성화대학 재정지원 사업 공고 안내</a></td><td>홍보담당관</td><td>2026-12-09</td><td>427</td></tr>
<tr><td class="no">9136</td><td class="title left"><a href="#" onclick="javascript:goView('294', '108018', '0', null, 'W', '1', 'N', '');" title="인공지능 “진로쌤”으로 더 촘촘해지는 학교 진로·학업설계 상담">x</a></td><td>홍보담당관</td><td>2026-12-08</td><td>1283</td></tr>
</tbody></table>`;
const MOE_VIEW = `<div class="synapTextWrap">
<div><br></div><div>정시 합격 예측서비스(EBSi) 실시, 나에게 맞는 대입 전략을 무료로 지원한다</div><div>- 수험생 누구나 12월 10일부터 무료로 정시 합격 가능성을 예측해 볼 수 있다</div>
</div>
<section class="attachment"><ul><li>
<span>[교육부 12-10(목) 조간보도자료] 정시 합격 예측 서비스(EBSi) 실시.hwpx
[ 799.6 KB ]</span><div class="view-btns"><a href="/boardCnts/fileDown.do?fileSeq=1">다운로드</a></div></li></ul>
<div class='codeView01'><img class='openCodeImg' src='/x.png' alt='출처표시_공공누리 공공저작물 자유이용허락'/></div></section>`;

describe("교육부 보도자료 파서", () => {
  it("목록: 글번호·제목·게시부서·날짜", () => {
    const rows = parseMoeList(MOE_LIST);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({ seq: "108042", title: "2027년 첨단산업 특성화대학 재정지원 사업 공고 안내", dept: "홍보담당관", date: "2026-12-09" });
    expect(rows[1].title).toContain("진로쌤");
  });
  it("상세: 제목 반복 제외한 본문 문장, 첨부 파일명, 공공누리 유형", () => {
    const d = parseMoeDetail(MOE_VIEW, "정시 합격 예측서비스(EBSi) 실시, 나에게 맞는 대입 전략을 무료로 지원한다");
    expect(d.sentences).toEqual(["- 수험생 누구나 12월 10일부터 무료로 정시 합격 가능성을 예측해 볼 수 있다"]);
    expect(d.attachments).toEqual([{ type: "HWPX", name: "[교육부 12-10(목) 조간보도자료] 정시 합격 예측 서비스(EBSi) 실시.hwpx" }]);
    expect(d.license).toBe("공공누리 제1유형(출처표시)");
  });
  it("원문 링크는 상세 페이지(첨부 다운로드 경로 아님)", () => {
    expect(moeViewUrl("108042")).toContain("/boardCnts/viewRenew.do?boardID=294&boardSeq=108042");
  });
});

const IRIS_JSON = {
  paginationInfo: { totalPageCount: 2 },
  listBsnsAncmBtinSitu: [
    { ancmId: "025097", sorgnNm: "농촌진흥청", ancmTl: "2027년도 농촌진흥청 농업과학기술 연구개발사업 신규과제 1차공모", ancmNo: "제2026-289호", blngGovdSeNm: "농촌진흥청", ancmDe: "2026-12-07", rcveStrDe: "2026.12.07", rcveEndDe: "2027.01.05", rcveStt: "진행중" },
    { ancmId: "<bad>", ancmTl: "x" },
  ],
};
const IRIS_VIEW = `<ul class="list_dot">
<li class="write col-md-6"><strong>소관부처</strong><span>교육부</span></li>
<li class="write col-md-6"><strong>전문기관</strong><span>한국연구재단</span></li>
<li class="write col-md-6"><strong>공고명</strong><span>평생교육 R&amp;D</span></li>
<li class="write col-md-6">
<strong>공고일자</strong><span>2026-12-08</span>
<ul><li><strong>재공고 여부</strong><span class="whether">N</span></li></ul></li>
<li class="write col-md-6"><strong>접수기간</strong><span>
2026-12-08 ~ 2026-12-16</span></li>
<li class="write col-md-6"><strong>사업담당자<br>연락처</strong> <span class="number">평생교육 2027 홍길동(0420000000)<br/></span></li>
</ul>
<div class="tb_contents"><strong class="title">■ 공고문</strong>
<div class="se-contents"><p><span>1. 사업 목적</span></p><p><span>성인학습자 원격교육 모델 개발</span></p><p><span>2. 신청 자격</span></p><p><span>고등교육법 제2조에 따른 학교</span></p><p><span>※ 사이버대학 제외</span></p></div></div>
<div id="fileControl" style="display: none"></div>`;

describe("IRIS 공고 파서", () => {
  it("목록: 잘못된 ID는 버림, 총 페이지 수", () => {
    const r = parseIrisList(IRIS_JSON);
    expect(r.rows.map((x) => x.ancmId)).toEqual(["025097"]);
    expect(r.totalPages).toBe(2);
  });
  it("상세 필드와 공고문 본문", () => {
    const d = parseIrisDetail(IRIS_VIEW);
    expect(d.fields["전문기관"]).toBe("한국연구재단");
    expect(d.fields["사업담당자연락처"]).toContain("홍길동");
    expect(d.text).toContain("고등교육법 제2조에 따른 학교");
  });
  it("본문에서 신청 자격·제외·목적 추출 → 분류 엔진 연결", () => {
    const d = parseIrisDetail(IRIS_VIEW);
    const s = extractSections(d.text);
    expect(s.eligibility).toContain("고등교육법 제2조에 따른 학교");
    expect(s.exclusion).toContain("사이버대학 제외");
    expect(s.purpose).toContain("성인학습자");
    const a = toAnnouncement(IRIS_JSON.listBsnsAncmBtinSitu[0], d);
    expect(a.src).toBe("nrf"); // 전문기관이 한국연구재단 → 연구재단 메뉴에도 표시
    expect(a.sourceUrl).toBe("https://www.iris.go.kr/contents/retrieveBsnsAncmView.do?ancmId=025097");
    expect(a.endAt).toBe("2026-12-16");
    // 긍정 표현(제2조 학교)과 제외(사이버대학)가 함께 있으므로 자동 확정하지 않음
    expect(classify({ title: a.title, purpose: a.purpose, eligibility: a.eligibility, exclusion: a.exclusion }).review).toBe("담당자 검토 필요");
  });
  it("'신규지원 대상과제' 같은 제목 문구는 자격으로 보지 않음 (실제 IRIS 공고에서 발견)", () => {
    expect(extractSections("2027년 한-스페인 에너지국제공동연구사업 신규지원대상 연구개발과제 공고\n공고문.hwpx").eligibility).toBe("");
    expect(extractSections("2026년 지역거점 AX 혁신 기술개발 사업 신규지원 대상과제 재공고").eligibility).toBe("");
    expect(extractSections("붙임 01. 2027년 AX실증밸리조성(R&D) 사업 신규지원대상 재공고 과제별 제안요청서(RFP).zip").eligibility).toBe("");
    expect(extractSections("ㅇ 지원 대상 : 2027년 상반기 종료 리더연구 연구책임자").eligibility).toContain("연구책임자");
  });
  it("본문에 자격이 없으면 빈 값 → 원문 확인 필요", () => {
    const a = toAnnouncement(IRIS_JSON.listBsnsAncmBtinSitu[0], { fields: {}, text: "협약을 위한 공고(공고문 생략)" });
    expect(a.eligibility).toBe("");
    expect(classify({ title: a.title, purpose: a.purpose, eligibility: a.eligibility }).review).toBe("원문 확인 필요");
  });
  it("상세 없이 목록만 있을 때 날짜 형식 변환", () => {
    const a = toAnnouncement(IRIS_JSON.listBsnsAncmBtinSitu[0]);
    expect(a.startAt).toBe("2026-12-07");
    expect(a.endAt).toBe("2027-01-05");
    expect(a.src).toBe("iris");
  });
});

describe("HTML 텍스트 변환", () => {
  it("스크립트 제거와 엔티티 복원", () => {
    expect(htmlToText("<p>R&amp;D <script>alert(1)</script>&#x00B7;연구</p>")).toBe("R&D ·연구");
  });
});
