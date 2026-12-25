import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema } from "@/lib/db";
import { createDownloadUrl, deleteStoredObject } from "@/lib/storage";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sql = await ensureSchema();
  const rows = (await sql`
    SELECT id, name, storage_key, mime_type, size_bytes, created_at
    FROM vault_files
    WHERE user_id = ${user.id}
    ORDER BY created_at DESC
  `) as Array<{
    id: string;
    name: string;
    storage_key: string;
    mime_type: string;
    size_bytes: string | number;
    created_at: string;
  }>;

  const files = await Promise.all(
    rows.map(async (r) => ({
      id: r.id,
      name: r.name,
      storage_key: r.storage_key,
      mime_type: r.mime_type,
      size_bytes: Number(r.size_bytes),
      created_at: r.created_at,
      downloadUrl: await createDownloadUrl(r.storage_key, r.name),
    }))
  );

  return NextResponse.json({ files });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const name = String(body.name ?? "").trim();
  const storageKey = String(body.storageKey ?? "").trim();
  const mimeType = String(body.mimeType ?? "application/octet-stream");
  const sizeBytes = Number(body.sizeBytes ?? 0);

  if (
    !name ||
    !storageKey.startsWith(`${user.id}/`) ||
    storageKey.includes("..")
  ) {
    return NextResponse.json({ error: "Invalid file metadata" }, { status: 400 });
  }

  const sql = await ensureSchema();
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  await sql`
    INSERT INTO vault_files (id, user_id, name, storage_key, mime_type, size_bytes, created_at)
    VALUES (${id}, ${user.id}, ${name}, ${storageKey}, ${mimeType}, ${sizeBytes}, ${createdAt})
  `;

  return NextResponse.json({ ok: true, id }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing file id" }, { status: 400 });

  const sql = await ensureSchema();
  const rows = (await sql`
    SELECT storage_key FROM vault_files WHERE id = ${id} AND user_id = ${user.id} LIMIT 1
  `) as Array<{ storage_key: string }>;

  if (!rows[0]) return NextResponse.json({ error: "File not found" }, { status: 404 });

  await deleteStoredObject(rows[0].storage_key);
  await sql`DELETE FROM vault_files WHERE id = ${id} AND user_id = ${user.id}`;

  return NextResponse.json({ ok: true });
}