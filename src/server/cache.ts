import "server-only";

/** 단순 메모리 캐시와 일일 호출량 카운터 (단일 서버 기준; 다중 서버는 DB/Redis로 교체) */
const store = new Map<string, { at: number; ttl: number; value: unknown }>();

export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.value as T;
  const value = await fn();
  store.set(key, { at: Date.now(), ttl: ttlMs, value });
  if (store.size > 500) store.delete(store.keys().next().value as string);
  return value;
}

const usage = new Map<string, { day: string; n: number }>();
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

export const quota = {
  used(name: string) {
    const u = usage.get(name);
    return u && u.day === today() ? u.n : 0;
  },
  /** limit이 0이면 호출을 허용하지 않는다(운영자가 한도를 정하기 전에는 비용 발생 방지). */
  tryTake(name: string, limit: number): boolean {
    if (limit <= 0) return false;
    const n = this.used(name);
    if (n >= limit) return false;
    usage.set(name, { day: today(), n: n + 1 });
    return true;
  },
  reset() { usage.clear(); store.clear(); },
};

/** 이용자별 요청량 제한 (분당 limit회). 외부 API 과다 호출 방지 */
const hits = new Map<string, { min: number; n: number }>();
export function rateLimit(req: Request, bucket: string, limit = 30): boolean {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const key = `${bucket}:${ip}`;
  const min = Math.floor(Date.now() / 60_000);
  const h = hits.get(key);
  const n = h && h.min === min ? h.n + 1 : 1;
  hits.set(key, { min, n });
  if (hits.size > 5000) hits.clear();
  return n <= limit;
}

/** 출처별 마지막 성공/오류 기록 (데이터 연계 상태 화면용) */
export const health = new Map<string, { ok?: string; err?: string }>();
export function markOk(id: string) { health.set(id, { ...health.get(id), ok: new Date().toISOString() }); }
export function markErr(id: string, msg: string) { health.set(id, { ...health.get(id), err: `${new Date().toISOString()} ${msg}` }); }
