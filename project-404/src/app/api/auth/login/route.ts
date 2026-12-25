import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import { createSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");

  const sql = await ensureSchema();
  const rows = (await sql`
    SELECT id, email, password_hash FROM users WHERE email = ${email} LIMIT 1
  `) as Array<{ id: string; email: string; password_hash: string }>;

  const user = rows[0];
  if (!user || !verifyPassword(password, user.password_hash)) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  await createSession(user.id);
  return NextResponse.json({ ok: true, user: { id: user.id, email: user.email } });
}