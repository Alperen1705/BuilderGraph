import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { consumeResetToken, createResetToken } from "@/lib/store/local-store";

const requestResetSchema = z.object({
  email: z.string().trim().email("invalidEmail"),
});

const confirmResetSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8, "weakPassword").max(128),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = requestResetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "invalidEmail" }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });
    const origin = new URL(request.url).origin;
    await sb.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    });
    return NextResponse.json({ ok: true, mode: "supabase" });
  }

  // Local dev store: generate a real one-time reset token so the full password reset flow is testable locally without an SMTP server.
  const token = createResetToken(parsed.data.email);
  return NextResponse.json({
    ok: true,
    mode: "local",
    resetPath: token ? `/reset-password?token=${token}` : null,
  });
}

export async function PUT(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = confirmResetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: parsed.error.issues[0]?.message ?? "weakPassword" }, { status: 400 });
  }

  const ok = consumeResetToken(parsed.data.token, parsed.data.newPassword);
  if (!ok) {
    return NextResponse.json({ errorCode: "errorDescription" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
