import "server-only";

/** 서버 전용 환경변수. 인증키는 브라우저로 내보내지 않는다. */
const v = (k: string) => {
  const s = process.env[k]?.trim();
  return s ? s : undefined;
};

export type NewsProvider = "auto" | "bigkinds" | "naver" | "link_only";

export const env = {
  /** 기본은 live(공식 사이트 수집). demo는 인터넷 없이 화면을 시연할 때만 */
  get dataMode(): "demo" | "live" {
    return v("DATA_MODE") === "demo" ? "demo" : "live";
  },
  get lawOc() { return v("LAW_API_OC"); },
  get kosisKey() { return v("KOSIS_API_KEY"); },
  get dataGoKey() { return v("DATA_GO_KR_API_KEY"); },
  get ecosKey() { return v("ECOS_API_KEY"); },
  get bigkindsKey() { return v("BIGKINDS_API_KEY"); },
  get bigkindsEndpoint() { return v("BIGKINDS_API_ENDPOINT"); },
  get naverId() { return v("NAVER_API_HUB_CLIENT_ID"); },
  get naverSecret() { return v("NAVER_API_HUB_CLIENT_SECRET"); },
  get naverEndpoint() { return v("NAVER_NEWS_ENDPOINT") ?? "https://openapi.naver.com/v1/search/news.json"; },
  get newsProvider(): NewsProvider {
    const p = v("NEWS_PROVIDER");
    return p === "bigkinds" || p === "naver" || p === "link_only" ? p : "auto";
  },
  get newsDailyLimit() {
    const n = Number(v("NEWS_DAILY_REQUEST_LIMIT"));
    return Number.isFinite(n) && n > 0 ? n : 0; // 0 = 한도 미설정 → 호출 안 함(비용 통제)
  },
  get adminToken() { return v("ADMIN_TOKEN"); },
  get databasePath() { return v("DATABASE_PATH") ?? "data/eduinsight.db"; },
};

/** 로그·오류 메시지에서 인증키 제거 */
export function redact(msg: string): string {
  let out = msg;
  for (const k of [env.lawOc, env.kosisKey, env.dataGoKey, env.ecosKey, env.bigkindsKey, env.naverId, env.naverSecret, env.adminToken]) {
    if (k) out = out.split(k).join("***");
  }
  return out.replace(/(apiKey|OC|serviceKey|access_key)=[^&\s]+/gi, "$1=***");
}
