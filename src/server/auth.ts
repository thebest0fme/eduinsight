import "server-only";
import { timingSafeEqual } from "node:crypto";
import { env } from "./env";

/**
 * 관리자 인증(초기 버전): ADMIN_TOKEN과 일치하는 Bearer 토큰만 허용.
 * ADMIN_TOKEN이 설정되지 않으면 관리자 기능은 모두 잠긴다(공개 배포 시 안전한 기본값).
 * 기관 SSO 등 정식 인증으로 교체할 때는 이 함수만 바꾸면 된다.
 */
export function isAdmin(req: Request): boolean {
  const token = env.adminToken;
  if (!token || token.length < 16) return false;
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(got), b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
