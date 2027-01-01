import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";

export const SESSION_COOKIE_NAME = "ura_session";
const SESSION_TTL_DAYS = 30;

export interface UserPreferences {
  defaultMode?: "quick" | "deep";
  answerStyle?: "simple" | "expert";
  language?: string;
  notificationsEnabled?: boolean;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  interests: string[];
  preferences: UserPreferences;
  onboarded: boolean;
  createdAt: string;
}

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  interests_json: string;
  preferences_json: string;
  onboarded: number;
  created_at: string;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const derived = scryptSync(password, salt, 64);
  const stored = Buffer.from(keyHex, "hex");
  if (derived.length !== stored.length) return false;
  return timingSafeEqual(derived, stored);
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function normalizePreferences(raw: unknown): UserPreferences {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const defaultMode = obj.defaultMode === "deep" ? "deep" : "quick";
  const rawStyle = obj.answerStyle;
  const answerStyle: "simple" | "expert" =
    rawStyle === "expert" || rawStyle === "detailed" ? "expert" : "simple";
  const language =
    typeof obj.language === "string" && obj.language.trim().length > 0
      ? obj.language.trim()
      : "English";
  const notificationsEnabled = obj.notificationsEnabled !== false;
  return { defaultMode, answerStyle, language, notificationsEnabled };
}

function rowToPublicUser(row: Record<string, unknown>): PublicUser {
  let interests: string[] = [];
  let preferences: UserPreferences = normalizePreferences({});
  try {
    interests = JSON.parse(String(row.interests_json ?? "[]"));
  } catch {
    interests = [];
  }
  try {
    preferences = normalizePreferences(JSON.parse(String(row.preferences_json ?? "{}")));
  } catch {
    preferences = normalizePreferences({});
  }
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    interests,
    preferences,
    onboarded: Boolean(Number(row.onboarded)),
    createdAt: String(row.created_at),
  };
}

export async function createSessionCookie(userId: string): Promise<void> {
  const db = await getDb();
  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await db.execute({
    sql: "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)",
    args: [randomUUID(), userId, tokenHash, expiresAt.toISOString(), now.toISOString()],
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const db = await getDb();
  const tokenHash = hashToken(rawToken);

  const res = await db.execute({
    sql: `SELECT u.id, u.name, u.email, u.password_hash, u.interests_json, u.preferences_json, u.onboarded, u.created_at, s.expires_at
          FROM sessions s
          JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ?`,
    args: [tokenHash],
  });

  const row = res.rows[0];
  if (!row) return null;

  if (new Date(String(row.expires_at)).getTime() <= Date.now()) {
    await db.execute({
      sql: "DELETE FROM sessions WHERE token_hash = ?",
      args: [tokenHash],
    });
    return null;
  }

  return rowToPublicUser(row as unknown as Record<string, unknown>);
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const db = await getDb();
    await db.execute({
      sql: "DELETE FROM sessions WHERE token_hash = ?",
      args: [hashToken(rawToken)],
    });
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  const db = await getDb();
  const res = await db.execute({
    sql: "SELECT id, name, email, password_hash, interests_json, preferences_json, onboarded, created_at FROM users WHERE email = ?",
    args: [email.trim().toLowerCase()],
  });
  const row = res.rows[0];
  if (!row) return null;
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    password_hash: String(row.password_hash),
    interests_json: String(row.interests_json ?? "[]"),
    preferences_json: String(row.preferences_json ?? "{}"),
    onboarded: Number(row.onboarded),
    created_at: String(row.created_at),
  };
}

export async function createUser(params: {
  name: string;
  email: string;
  password: string;
}): Promise<PublicUser> {
  const db = await getDb();
  const id = randomUUID();
  const normalizedEmail = params.email.trim().toLowerCase();
  const passwordHash = hashPassword(params.password);
  const createdAt = new Date().toISOString();

  await db.execute({
    sql: `INSERT INTO users (id, name, email, password_hash, interests_json, preferences_json, onboarded, created_at)
          VALUES (?, ?, ?, ?, '[]', '{}', 0, ?)`,
    args: [id, params.name.trim(), normalizedEmail, passwordHash, createdAt],
  });

  return {
    id,
    name: params.name.trim(),
    email: normalizedEmail,
    interests: [],
    preferences: normalizePreferences({}),
    onboarded: false,
    createdAt,
  };
}
