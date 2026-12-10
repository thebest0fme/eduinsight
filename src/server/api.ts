import "server-only";
import { NextResponse } from "next/server";
import { redact } from "./env";
import { rateLimit } from "./cache";

export const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

export const fail = (message: string, status = 400) => json({ error: redact(message) }, status);

/** 검색어 등 사용자 입력: 길이 제한, 제어문자 제거 */
export function param(url: URL, key: string, max = 200): string {
  return (url.searchParams.get(key) ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
}

export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

export function limited(req: Request, bucket: string, perMin = 30) {
  return rateLimit(req, bucket, perMin) ? null : fail("요청이 너무 많습니다. 잠시 후 다시 시도하세요.", 429);
}
