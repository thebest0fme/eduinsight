import { describe, expect, it } from "vitest";
import { classify } from "@/lib/engine/classify";
import { DEMO_ANNOUNCEMENTS } from "@/server/demo";

/** 기획서 20-2 공고 참여 자격 분류 테스트 — 테스트용 가상 사례(운영 데이터와 분리) */
const byId = Object.fromEntries(DEMO_ANNOUNCEMENTS.map((a) => [a.id, a]));
const run = (id: string) => {
  const a = byId[id];
  return classify({ title: a.title, purpose: a.purpose, eligibility: a.eligibility, exclusion: a.exclusion, conditions: a.conditions, amended: a.amended });
};

describe("참여 가능성 분류 엔진", () => {
  it("제2조 제5호(원격대학 포함) → 1순위", () => {
    const r = run("DEMO-A01");
    expect(r.classes).toEqual([1]);
    expect(r.qualifier).toBe("기관 유형상 참여 가능·세부 요건 확인 필요");
  });
  it("한국방송통신대학교 명시 → 1순위", () => expect(run("DEMO-A02").classes).toEqual([1]));
  it("제2조에 따른 학교 전체 → 1순위", () => expect(run("DEMO-A03").classes).toEqual([1]));
  it("국립대학(유형 미명시) → 2순위", () => expect(run("DEMO-A04").classes).toEqual([2]));
  it("제1호 한정 + 목적 부합 → 3순위, 확인된 제한 요인만", () => {
    const r = run("DEMO-A05");
    expect(r.classes).toEqual([3]);
    expect(r.factors.map((f) => f.key).sort()).toEqual(["가", "나", "다", "바"]);
  });
  it("원격대학 제외 + 컨소시엄 경로 → 3·4순위", () => expect(run("DEMO-A06").classes).toEqual([3, 4]));
  it("제외 조건의 예외 → 자동 확정 안 함", () => {
    const r = run("DEMO-A07");
    expect(r.classes).toEqual([2, 4]);
    expect(r.review).toBe("담당자 검토 필요");
  });
  it("주관/공동 자격 차이 → 간접 참여", () => expect(run("DEMO-A08").classes).toContain(4));
  it("개인 연구자 자격 별도 표시", () => expect(run("DEMO-A09").modes).toContain("소속 교원 개인 연구자 자격"));
  it("첨부파일에만 자격 → 원문 확인 필요", () => expect(run("DEMO-A10").review).toBe("원문 확인 필요"));
  it("변경공고 감지", () => expect(run("DEMO-A11").flags.join()).toContain("변경공고"));
  it("부합도 낮은 국립대 사업 → 5순위", () => expect(run("DEMO-A12").classes).toEqual([5]));
  it("띄어쓰기 차이 흡수", () => {
    expect(classify({ title: "t", purpose: "", eligibility: "고등교육법  제 2 조 제 5 호에 따른 학교" }).classes).toEqual([1]);
  });
  it("긍정 표현 + 제외 조건 → 담당자 검토", () => {
    const r = classify({ title: "t", purpose: "", eligibility: "고등교육법 제2조 각 호의 학교", exclusion: "사이버대학 제외" });
    expect(r.review).toBe("담당자 검토 필요");
    expect(r.classes).not.toContain(1);
  });
});
