import { NextResponse } from "next/server";
import { DEMO_SHOWCASE_COOKIE } from "@/lib/auth/session";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const enabled = Boolean(body?.enabled);
  const res = NextResponse.json({ ok: true, enabled });
  res.cookies.set(DEMO_SHOWCASE_COOKIE, enabled ? "1" : "0", {
    path: "/",
    sameSite: "lax",
    maxAge: 365 * 86400,
  });
  return res;
}
