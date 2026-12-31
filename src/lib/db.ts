import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { ActivityEvent, ResearchReport } from "./types";

let dbInstance: DatabaseSync | null = null;

function getDbPath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(process.cwd(), configured);
  }
  return path.resolve(process.cwd(), "data", "research.db");
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dbPath = getDbPath();
  mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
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

  dbInstance = db;
  return db;
}

export function saveReportToDb(report: ResearchReport, activity: ActivityEvent[]): void {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT INTO reports (id, question, mode, topic_domain, title, report_json, activity_json, created_at, saved)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      report_json = excluded.report_json,
      activity_json = excluded.activity_json
  `);
  stmt.run(
    report.id,
    report.question,
    report.mode,
    report.topicDomain,
    report.title,
    JSON.stringify(report),
    JSON.stringify(activity),
    report.createdAt
  );
}

export function getReportById(id: string): { report: ResearchReport; activity: ActivityEvent[] } | null {
  const db = getDb();
  const row = db
    .prepare("SELECT report_json, activity_json FROM reports WHERE id = ?")
    .get(id) as { report_json: string; activity_json: string } | undefined;

  if (!row) return null;
  return {
    report: JSON.parse(row.report_json) as ResearchReport,
    activity: JSON.parse(row.activity_json) as ActivityEvent[],
  };
}

export function listRecentReports(limit = 20): Array<{
  id: string;
  question: string;
  mode: string;
  topicDomain: string;
  title: string;
  createdAt: string;
  sourceCount: number;
}> {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, question, mode, topic_domain, title, report_json, created_at FROM reports ORDER BY created_at DESC LIMIT ?"
    )
    .all(limit) as Array<{
    id: string;
    question: string;
    mode: string;
    topic_domain: string;
    title: string;
    report_json: string;
    created_at: string;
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
      sourceCount,
    };
  });
}
