import { mkdirSync } from "node:fs";
import path from "node:path";
import { type Client, createClient } from "@libsql/client";
import type { ActivityEvent, ResearchReport } from "./types";

let clientInstance: Client | null = null;
let initPromise: Promise<void> | null = null;

function getLocalDbUrl(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  const resolved = configured
    ? path.isAbsolute(configured)
      ? configured
      : path.resolve(process.cwd(), configured)
    : path.resolve(process.cwd(), "data", "research.db");

  const finalPath =
    process.env.VERCEL && !path.isAbsolute(configured ?? "")
      ? path.join("/tmp", path.basename(resolved))
      : resolved;

  mkdirSync(path.dirname(finalPath), { recursive: true });
  return `file:${finalPath.replace(/\\/g, "/")}`;
}

export function getClient(): Client {
  if (clientInstance) return clientInstance;

  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (tursoUrl) {
    clientInstance = createClient({
      url: tursoUrl,
      authToken: tursoToken || undefined,
    });
  } else {
    clientInstance = createClient({
      url: getLocalDbUrl(),
    });
  }

  return clientInstance;
}

async function ensureColumn(db: Client, table: string, column: string, definition: string) {
  const info = await db.execute(`PRAGMA table_info(${table})`);
  const hasCol = info.rows.some((r) => String(r.name) === column);
  if (!hasCol) {
    await db.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export async function getDb(): Promise<Client> {
  const db = getClient();

  if (!initPromise) {
    initPromise = (async () => {
      await db.execute(`PRAGMA foreign_keys = ON`);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          interests_json TEXT NOT NULL DEFAULT '[]',
          preferences_json TEXT NOT NULL DEFAULT '{}',
          onboarded INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        )
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          token_hash TEXT NOT NULL UNIQUE,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS password_resets (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          token_hash TEXT NOT NULL UNIQUE,
          expires_at TEXT NOT NULL,
          used INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);

      await db.execute(`
        CREATE TABLE IF NOT EXISTS notifications (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          report_id TEXT,
          is_read INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `);

      await db.execute(`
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
        )
      `);

      await ensureColumn(db, "reports", "user_id", "TEXT");
      await ensureColumn(db, "reports", "saved", "INTEGER NOT NULL DEFAULT 0");
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }

  await initPromise;
  return db;
}

export async function saveReportToDb(
  report: ResearchReport,
  activity: ActivityEvent[],
  userId: string
): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: `
      INSERT INTO reports (id, user_id, question, mode, topic_domain, title, report_json, activity_json, created_at, saved)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        report_json = excluded.report_json,
        activity_json = excluded.activity_json
    `,
    args: [
      report.id,
      userId,
      report.question,
      report.mode,
      report.topicDomain,
      report.title,
      JSON.stringify(report),
      JSON.stringify(activity),
      report.createdAt,
    ],
  });
}

export async function getReportByIdForUser(
  id: string,
  userId: string
): Promise<{ report: ResearchReport; activity: ActivityEvent[]; saved: boolean } | null> {
  const db = await getDb();
  const res = await db.execute({
    sql: "SELECT report_json, activity_json, saved FROM reports WHERE id = ? AND user_id = ?",
    args: [id, userId],
  });
  const row = res.rows[0];
  if (!row) return null;

  return {
    report: JSON.parse(String(row.report_json)) as ResearchReport,
    activity: JSON.parse(String(row.activity_json)) as ActivityEvent[],
    saved: Boolean(Number(row.saved)),
  };
}

export async function listRecentReportsForUser(
  userId: string,
  limit = 30
): Promise<
  Array<{
    id: string;
    question: string;
    mode: string;
    topicDomain: string;
    title: string;
    createdAt: string;
    saved: boolean;
    sourceCount: number;
  }>
> {
  const db = await getDb();
  const res = await db.execute({
    sql: "SELECT id, question, mode, topic_domain, title, report_json, created_at, saved FROM reports WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
    args: [userId, limit],
  });

  return res.rows.map((r) => {
    let sourceCount = 0;
    try {
      const parsed = JSON.parse(String(r.report_json)) as ResearchReport;
      sourceCount = parsed.sources?.length ?? 0;
    } catch {
      sourceCount = 0;
    }
    return {
      id: String(r.id),
      question: String(r.question),
      mode: String(r.mode),
      topicDomain: String(r.topic_domain),
      title: String(r.title),
      createdAt: String(r.created_at),
      saved: Boolean(Number(r.saved)),
      sourceCount,
    };
  });
}
