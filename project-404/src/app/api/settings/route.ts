import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema } from "@/lib/db";
import { encryptSecret } from "@/lib/crypto";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sql = await ensureSchema();
  const rows = (await sql`
    SELECT github_username, github_token_encrypted, updated_at
    FROM user_settings
    WHERE user_id = ${user.id}
    LIMIT 1
  `) as Array<{
    github_username: string;
    github_token_encrypted: string | null;
    updated_at: string;
  }>;

  const row = rows[0];
  return NextResponse.json({
    githubUsername: row?.github_username ?? "",
    hasToken: Boolean(row?.github_token_encrypted),
    updatedAt: row?.updated_at ?? null,
  });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const githubUsername = String(body.githubUsername ?? "").trim();
  const githubToken = String(body.githubToken ?? "").trim();
  const clearToken = Boolean(body.clearToken);

  const sql = await ensureSchema();
  const existing = (await sql`
    SELECT github_token_encrypted FROM user_settings WHERE user_id = ${user.id} LIMIT 1
  `) as Array<{ github_token_encrypted: string | null }>;

  let tokenToSave: string | null = existing[0]?.github_token_encrypted ?? null;
  if (clearToken) tokenToSave = null;
  else if (githubToken) tokenToSave = encryptSecret(githubToken);

  const updatedAt = new Date().toISOString();
  await sql`
    INSERT INTO user_settings (user_id, github_username, github_token_encrypted, updated_at)
    VALUES (${user.id}, ${githubUsername}, ${tokenToSave}, ${updatedAt})
    ON CONFLICT (user_id) DO UPDATE SET
      github_username = EXCLUDED.github_username,
      github_token_encrypted = EXCLUDED.github_token_encrypted,
      updated_at = EXCLUDED.updated_at
  `;

  return NextResponse.json({ ok: true });
}