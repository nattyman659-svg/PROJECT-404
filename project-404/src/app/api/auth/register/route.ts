import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { hashPassword } from "@/lib/crypto";
import { createSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  if (process.env.DISABLE_SIGNUP === "true") {
    return NextResponse.json(
      { error: "New registrations are disabled on PROJECT 404." },
      { status: 403 }
    );
  }

  const body = await req.json();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");

  if (!email.includes("@") || password.length < 8) {
    return NextResponse.json(
      { error: "Valid email and password (min 8 characters) required." },
      { status: 400 }
    );
  }

  const sql = await ensureSchema();
  const existing = (await sql`
    SELECT id FROM users WHERE email = ${email} LIMIT 1
  `) as Array<{ id: string }>;

  if (existing.length > 0) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const userId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await sql`
    INSERT INTO users (id, email, password_hash, created_at)
    VALUES (${userId}, ${email}, ${hashPassword(password)}, ${createdAt})
  `;

  await createSession(userId);
  return NextResponse.json({ ok: true, user: { id: userId, email } }, { status: 201 });
}
