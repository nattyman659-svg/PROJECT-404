import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema } from "@/lib/db";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sql = await ensureSchema();
  const notes = await sql`
    SELECT id, title, content, repo_tag, category, created_at
    FROM notes
    WHERE user_id = ${user.id}
    ORDER BY created_at DESC
  `;

  return NextResponse.json({ notes });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const title = String(body.title ?? "").trim();
  if (!title) return NextResponse.json({ error: "Title is required" }, { status: 400 });

  const id = crypto.randomUUID();
  const content = String(body.content ?? "");
  const repoTag = String(body.repo_tag ?? "").trim();
  const category = String(body.category ?? "note");
  const createdAt = new Date().toISOString();

  const sql = await ensureSchema();
  await sql`
    INSERT INTO notes (id, user_id, title, content, repo_tag, category, created_at)
    VALUES (${id}, ${user.id}, ${title}, ${content}, ${repoTag}, ${category}, ${createdAt})
  `;

  return NextResponse.json(
    { note: { id, title, content, repo_tag: repoTag, category, created_at: createdAt } },
    { status: 201 }
  );
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing note id" }, { status: 400 });

  const sql = await ensureSchema();
  await sql`DELETE FROM notes WHERE id = ${id} AND user_id = ${user.id}`;

  return NextResponse.json({ ok: true });
}