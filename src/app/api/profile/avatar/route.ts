import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { readLocalDb, saveLocalUpload, writeLocalDb } from "@/lib/store/local-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_BYTES = 2 * 1024 * 1024;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing image file" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json({ error: "Only PNG, JPEG and WebP images are allowed." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Avatar image must be 2 MB or smaller." }, { status: 400 });
  }

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const fileName = `avatar-${Date.now()}.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });
    const storagePath = `${user.id}/${fileName}`;
    const { error } = await sb.storage.from("avatars").upload(storagePath, bytes, {
      contentType: file.type,
      upsert: true,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    const { data: pub } = sb.storage.from("avatars").getPublicUrl(storagePath);
    const avatarUrl = pub.publicUrl;
    await sb.from("users").update({ avatar_url: avatarUrl }).eq("id", user.id);
    await sb.from("developer_profiles").update({ avatar_url: avatarUrl }).eq("user_id", user.id);
    return NextResponse.json({ ok: true, avatarUrl });
  }

  const stored = saveLocalUpload("avatars", `${user.id}/${fileName}`, bytes);
  const avatarUrl = `/api/uploads/${stored}`;
  const db = readLocalDb();
  const u = db.users.find((x) => x.id === user.id);
  if (u) u.avatarUrl = avatarUrl;
  const dev = db.developers.find((d) => d.userId === user.id);
  if (dev) dev.avatarUrl = avatarUrl;
  writeLocalDb(db);

  return NextResponse.json({ ok: true, avatarUrl });
}
