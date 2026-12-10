import "server-only";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { env } from "./env";
import { REVIEW_STATES, type ReviewState } from "@/config/classification";

/**
 * SQLite (Node 내장 node:sqlite, 별도 설치 불필요)
 * - 공통 분류 결과의 관리자 확정·수정 기록(reviews, review_history)
 * - 서버리스처럼 디스크가 유지되지 않는 환경에서는 PostgreSQL 등으로 교체 (README 참고)
 * 개인 메모·북마크는 브라우저(localStorage)에만 저장하며 이 DB에 넣지 않는다.
 */
let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (db) return db;
  const file = env.databasePath === ":memory:" ? ":memory:" : path.resolve(/*turbopackIgnore: true*/ process.cwd(), env.databasePath);
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS reviews (
      item_id TEXT PRIMARY KEY,
      state TEXT NOT NULL,
      class_override TEXT,
      confirmed_org TEXT,
      confirmed_at TEXT,
      basis TEXT,
      document TEXT,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS items (
      source TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      first_seen TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (source, id)
    );
    CREATE TABLE IF NOT EXISTS collect_runs (
      source TEXT PRIMARY KEY,
      last_try TEXT,
      last_ok TEXT,
      last_error TEXT
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS review_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id TEXT NOT NULL,
      snapshot TEXT NOT NULL,
      changed_at TEXT NOT NULL
    );
  `);
  return db;
}

export interface Review {
  itemId: string;
  state: ReviewState;
  classOverride?: string;
  confirmedOrg?: string;
  confirmedAt?: string;
  basis?: string;
  document?: string;
  updatedAt: string;
}

export function getReviews(ids: string[]): Record<string, Review> {
  if (!ids.length) return {};
  const rows = getDb().prepare(`SELECT * FROM reviews WHERE item_id IN (${ids.map(() => "?").join(",")})`).all(...ids) as Record<string, string | null>[];
  return Object.fromEntries(rows.map((r) => [r.item_id as string, {
    itemId: r.item_id as string, state: r.state as ReviewState, classOverride: r.class_override ?? undefined,
    confirmedOrg: r.confirmed_org ?? undefined, confirmedAt: r.confirmed_at ?? undefined,
    basis: r.basis ?? undefined, document: r.document ?? undefined, updatedAt: r.updated_at as string,
  }]));
}

export function saveReview(input: Omit<Review, "updatedAt">): Review {
  if (!/^[\w-]{1,80}$/.test(input.itemId)) throw new Error("잘못된 자료 ID");
  if (!REVIEW_STATES.includes(input.state)) throw new Error("잘못된 검토 상태");
  if (input.state === "주관부처·전문기관 공식 확인 완료" && (!input.confirmedOrg || !input.confirmedAt || !input.basis)) {
    throw new Error("공식 확인 완료는 확인기관·확인일·확인 근거가 필요합니다");
  }
  const clip = (s?: string) => (s ? s.slice(0, 2000) : null);
  const r: Review = { ...input, updatedAt: new Date().toISOString() };
  const d = getDb();
  d.prepare(`INSERT INTO reviews (item_id,state,class_override,confirmed_org,confirmed_at,basis,document,updated_at)
    VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(item_id) DO UPDATE SET state=excluded.state,class_override=excluded.class_override,confirmed_org=excluded.confirmed_org,
    confirmed_at=excluded.confirmed_at,basis=excluded.basis,document=excluded.document,updated_at=excluded.updated_at`)
    .run(r.itemId, r.state, clip(r.classOverride), clip(r.confirmedOrg), clip(r.confirmedAt), clip(r.basis), clip(r.document), r.updatedAt);
  d.prepare("INSERT INTO review_history (item_id,snapshot,changed_at) VALUES (?,?,?)").run(r.itemId, JSON.stringify(r), r.updatedAt);
  return r;
}

/** 수집 자료 저장 (출처·ID 기준 중복 방지, 최초 수집일과 갱신일 구분) */
export function upsertItems(source: string, items: { id: string }[]) {
  const d = getDb(), now = new Date().toISOString();
  const st = d.prepare(`INSERT INTO items (source,id,data,first_seen,updated_at) VALUES (?,?,?,?,?)
    ON CONFLICT(source,id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at`);
  for (const it of items) st.run(source, it.id, JSON.stringify(it), now, now);
}

export function getItems<T>(source: string, limit = 500): T[] {
  return (getDb().prepare("SELECT data FROM items WHERE source=? ORDER BY updated_at DESC LIMIT ?").all(source, limit) as { data: string }[])
    .map((r) => JSON.parse(r.data) as T);
}

export function getItem<T>(source: string, id: string): T | undefined {
  const r = getDb().prepare("SELECT data FROM items WHERE source=? AND id=?").get(source, id) as { data: string } | undefined;
  return r ? (JSON.parse(r.data) as T) : undefined;
}

export interface CollectRun { lastTry?: string; lastOk?: string; lastError?: string }
export function getRun(source: string): CollectRun {
  const r = getDb().prepare("SELECT * FROM collect_runs WHERE source=?").get(source) as Record<string, string | null> | undefined;
  return { lastTry: r?.last_try ?? undefined, lastOk: r?.last_ok ?? undefined, lastError: r?.last_error ?? undefined };
}
export function setRun(source: string, ok: boolean, error?: string) {
  const now = new Date().toISOString();
  getDb().prepare(`INSERT INTO collect_runs (source,last_try,last_ok,last_error) VALUES (?,?,?,?)
    ON CONFLICT(source) DO UPDATE SET last_try=excluded.last_try,
      last_ok=CASE WHEN ? THEN excluded.last_try ELSE collect_runs.last_ok END,
      last_error=CASE WHEN ? THEN NULL ELSE excluded.last_error END`)
    .run(source, now, ok ? now : null, ok ? null : (error ?? "오류").slice(0, 500), ok ? 1 : 0, ok ? 1 : 0);
}

/** 관리자 설정(예: 사업 적합도 가중치). JSON으로 저장 */
export function getSetting<T>(key: string, fallback: T): T {
  const row = getDb().prepare("SELECT value FROM settings WHERE key=?").get(key) as { value: string } | undefined;
  if (!row) return fallback;
  try { return JSON.parse(row.value) as T; } catch { return fallback; }
}

export function setSetting(key: string, value: unknown) {
  getDb().prepare(`INSERT INTO settings (key,value,updated_at) VALUES (?,?,?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at`)
    .run(key, JSON.stringify(value), new Date().toISOString());
}

export function reviewHistory(itemId: string): Review[] {
  return (getDb().prepare("SELECT snapshot FROM review_history WHERE item_id=? ORDER BY id DESC LIMIT 50").all(itemId) as { snapshot: string }[])
    .map((r) => JSON.parse(r.snapshot));
}
