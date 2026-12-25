import crypto from "crypto";
import { cookies } from "next/headers";
import { ensureSchema } from "@/lib/db";
import { hashSessionToken } from "@/lib/crypto";

export const SESSION_COOKIE = "project404_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

export interface SessionUser {
  id: string;
  email: string;
}

export async function createSession(userId: string) {
  const sql = await ensureSchema();
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const createdAt = new Date().toISOString();

  await sql`
    INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
    VALUES (${crypto.randomUUID()}, ${userId}, ${tokenHash}, ${expiresAt}, ${createdAt})
  `;

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function destroySession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE)?.value;

  if (rawToken) {
    const sql = await ensureSchema();
    const tokenHash = hashSessionToken(rawToken);
    await sql`DELETE FROM sessions WHERE token_hash = ${tokenHash}`;
  }

  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE)?.value;
  if (!rawToken) return null;

  const sql = await ensureSchema();
  const tokenHash = hashSessionToken(rawToken);
  const now = Math.floor(Date.now() / 1000);

  const rows = (await sql`
    SELECT u.id, u.email
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash} AND s.expires_at > ${now}
    LIMIT 1
  `) as Array<{ id: string; email: string }>;

  if (!rows[0]) return null;
  return { id: String(rows[0].id), email: String(rows[0].email) };
}