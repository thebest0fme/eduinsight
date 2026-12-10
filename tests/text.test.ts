import { describe, expect, it } from "vitest";
import { extract } from "@/lib/text/keywords";
import { mapTopic } from "@/config/laws";
import { matchTopics } from "@/config/stats";

describe("키워드·추천 규칙", () => {
  it("정책명과 핵심 키워드 추출, 불용어 제거", () => {
    const x = extract("「2027년 대학혁신지원사업 기본계획」 시안 발표");
    expect(x.policies).toEqual(["2027년 대학혁신지원사업 기본계획"]);
    expect(x.keywords).not.toContain("발표");
  });
  it("업무 주제 → 법령", () => expect(mapTopic("국외출장").map((x) => x.law.name)).toContain("공무원 여비 규정"));
  it("통계 주제 식별", () => expect(matchTopics("학령인구 감소에 따른 대학 입학자원 변화").map((t) => t.topic.name)).toContain("학령인구 감소"));
  it("관련 없는 검색어는 추천 안 함", () => expect(matchTopics("오늘 점심 메뉴")).toEqual([]));
});
