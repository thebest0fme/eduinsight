import { describe, expect, it } from "vitest";

process.env.DATABASE_PATH = ":memory:";
const { saveReview, getReviews, reviewHistory, setSetting, getSetting } = await import("@/server/db");
const { isAdmin } = await import("@/server/auth");
const { assertAllowed } = await import("@/server/http");
const { redact } = await import("@/server/env");

describe("검토 기록 DB", () => {
  it("검토 상태 저장·조회·이력", () => {
    saveReview({ itemId: "A1", state: "담당자 검토 완료", basis: "공고문 3쪽 확인" });
    saveReview({ itemId: "A1", state: "주관부처·전문기관 공식 확인 완료", confirmedOrg: "한국연구재단", confirmedAt: "2026-12-09", basis: "유선 회신 후 공문" });
    expect(getReviews(["A1"]).A1.state).toBe("주관부처·전문기관 공식 확인 완료");
    expect(reviewHistory("A1")).toHaveLength(2);
  });
  it("공식 확인 완료는 확인기관·확인일·근거 필수", () => {
    expect(() => saveReview({ itemId: "A2", state: "주관부처·전문기관 공식 확인 완료" })).toThrow();
  });
  it("잘못된 ID·상태 거부", () => {
    expect(() => saveReview({ itemId: "../x", state: "자동 분류" })).toThrow();
    // @ts-expect-error 잘못된 상태
    expect(() => saveReview({ itemId: "A3", state: "확정" })).toThrow();
  });
  it("관리자 설정 저장", () => {
    setSetting("fitWeights", { a: 1 });
    expect(getSetting("fitWeights", {})).toEqual({ a: 1 });
  });
});

describe("보안", () => {
  it("ADMIN_TOKEN 미설정이면 관리자 차단", () => {
    delete process.env.ADMIN_TOKEN;
    expect(isAdmin(new Request("http://x", { headers: { authorization: "Bearer anything" } }))).toBe(false);
  });
  it("토큰 일치 시에만 허용", () => {
    process.env.ADMIN_TOKEN = "0123456789abcdef-test";
    expect(isAdmin(new Request("http://x", { headers: { authorization: "Bearer 0123456789abcdef-test" } }))).toBe(true);
    expect(isAdmin(new Request("http://x", { headers: { authorization: "Bearer wrong" } }))).toBe(false);
    delete process.env.ADMIN_TOKEN;
  });
  it("허용되지 않은 호스트 호출 차단(SSRF)", () => {
    expect(() => assertAllowed("http://169.254.169.254/latest")).toThrow();
    expect(() => assertAllowed("https://evil.example.com/")).toThrow();
    expect(() => assertAllowed("https://kosis.kr/openapi/x")).not.toThrow();
  });
  it("오류 메시지에서 인증키 제거", () => {
    process.env.KOSIS_API_KEY = "SECRETKEY123";
    expect(redact("fail https://kosis.kr/?apiKey=SECRETKEY123&x=1")).not.toContain("SECRETKEY123");
    delete process.env.KOSIS_API_KEY;
  });
});
