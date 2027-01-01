import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { ActivityEvent, ResearchReport } from "./types";

let dbInstance: DatabaseSync | null = null;

function getDbPath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (configured) {
    // On Vercel serverless, the project directory is read-only; route relative DB paths to /tmp.
    if (process.env.VERCEL && !path.isAbsolute(configured)) {
      return path.join("/tmp", path.basename(configured));
    }
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(process.cwd(), configured);
  }
  if (process.env.VERCEL) {
    return "/tmp/research.db";
  }
  return path.resolve(process.cwd(), "data", "research.db");
}

function ensureColumn(db: DatabaseSync, table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dbPath = getDbPath();
  mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      interests_json TEXT NOT NULL DEFAULT '[]',
      preferences_json TEXT NOT NULL DEFAULT '{}',
      onboarded INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      report_id TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      question TEXT NOT NULL,
      mode TEXT NOT NULL,
      topic_domain TEXT NOT NULL,
      title TEXT NOT NULL,
      report_json TEXT NOT NULL,
      activity_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      saved INTEGER NOT NULL DEFAULT 0
    );
  `);

  // Safe migration for existing Stage 1 DBs
  ensureColumn(db, "reports", "user_id", "TEXT");
  ensureColumn(db, "reports", "saved", "INTEGER NOT NULL DEFAULT 0");

  dbInstance = db;
  return db;
}

export function saveReportToDb(
  report: ResearchReport,
  activity: ActivityEvent[],
  userId: string
): void {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT INTO reports (id, user_id, question, mode, topic_domain, title, report_json, activity_json, created_at, saved)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      report_json = excluded.report_json,
      activity_json = excluded.activity_json
  `);
  stmt.run(
    report.id,
    userId,
    report.question,
    report.mode,
    report.topicDomain,
    report.title,
    JSON.stringify(report),
    JSON.stringify(activity),
    report.createdAt
  );
}

export function getReportByIdForUser(
  id: string,
  userId: string
): { report: ResearchReport; activity: ActivityEvent[]; saved: boolean } | null {
  const db = getDb();
  const row = db
    .prepare("SELECT report_json, activity_json, saved FROM reports WHERE id = ? AND user_id = ?")
    .get(id, userId) as
    | { report_json: string; activity_json: string; saved: number }
    | undefined;

  if (!row) return null;
  return {
    report: JSON.parse(row.report_json) as ResearchReport,
    activity: JSON.parse(row.activity_json) as ActivityEvent[],
    saved: Boolean(row.saved),
  };
}

export function listRecentReportsForUser(userId: string, limit = 30): Array<{
  id: string;
  question: string;
  mode: string;
  topicDomain: string;
  title: string;
  createdAt: string;
  saved: boolean;
  sourceCount: number;
}> {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, question, mode, topic_domain, title, report_json, created_at, saved FROM reports WHERE user_id = ? ORDER BY created_at DESC LIMIT ?"
    )
    .all(userId, limit) as Array<{
    id: string;
    question: string;
    mode: string;
    topic_domain: string;
    title: string;
    report_json: string;
    created_at: string;
    saved: number;
  }>;

  return rows.map((r) => {
    let sourceCount = 0;
    try {
      const parsed = JSON.parse(r.report_json) as ResearchReport;
      sourceCount = parsed.sources?.length ?? 0;
    } catch {
      sourceCount = 0;
    }
    return {
      id: r.id,
      question: r.question,
      mode: r.mode,
      topicDomain: r.topic_domain,
      title: r.title,
      createdAt: r.created_at,
      saved: Boolean(r.saved),
      sourceCount,
    };
  });
}
