import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { hashPassword, readLocalDb, writeLocalDb } from "@/lib/store/local-store";

const schema = z.object({
  newPassword: z.string().min(8, "weakPassword").max(128),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "weakPassword" }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });
    const { error } = await sb.auth.updateUser({ password: parsed.data.newPassword });
    if (error) {
      return NextResponse.json({ errorCode: "errorDescription", message: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  const db = readLocalDb();
  const record = db.users.find((u) => u.id === user.id);
  if (!record) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });
  record.passwordHash = hashPassword(parsed.data.newPassword);
  record.updatedAt = new Date().toISOString();
  writeLocalDb(db);
  return NextResponse.json({ ok: true });
}
