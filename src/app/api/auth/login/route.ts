import { NextResponse } from "next/server";
import { z } from "zod";
import { LOCAL_SESSION_COOKIE } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import {
  readLocalDb,
  signLocalSession,
  toAuthUser,
  verifyPassword,
} from "@/lib/store/local-store";

const loginSchema = z.object({
  email: z.string().trim().email("invalidEmail"),
  password: z.string().min(1, "invalidCredentials"),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: parsed.error.issues[0]?.message ?? "invalidCredentials" }, { status: 400 });
  }
  const { email, password } = parsed.data;

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      return NextResponse.json({ errorCode: "invalidCredentials" }, { status: 401 });
    }
    return NextResponse.json({ ok: true });
  }

  const db = readLocalDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return NextResponse.json({ errorCode: "invalidCredentials" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true, user: toAuthUser(user) });
  res.cookies.set(LOCAL_SESSION_COOKIE, signLocalSession(user.id), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 86400,
  });
  return res;
}
