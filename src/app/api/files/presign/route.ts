import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createUploadUrl } from "@/lib/storage";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const fileName = String(body.fileName ?? "").trim();
  const contentType = String(body.contentType ?? "application/octet-stream");
  if (!fileName) {
    return NextResponse.json({ error: "fileName is required" }, { status: 400 });
  }

  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.{2,}/g, ".").slice(-180);
  const storageKey = `${user.id}/${Date.now()}-${safeName}`;
  const uploadUrl = await createUploadUrl(storageKey, contentType);

  return NextResponse.json({ uploadUrl, storageKey });
}