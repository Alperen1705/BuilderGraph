import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { newId, readLocalDb, writeLocalDb } from "@/lib/store/local-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const reportSchema = z.object({
  targetType: z.enum(["funding_opportunity", "funding_provider", "project", "developer"]),
  targetId: z.string().trim().min(1).max(120),
  reason: z.enum([
    "fake_listing",
    "misleading_promise",
    "unverified_claim",
    "impersonation",
    "spam",
  ]),
  details: z.string().trim().min(5).max(2000),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please provide report details (at least 5 characters)." },
      { status: 400 },
    );
  }
  const input = parsed.data;

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });
    const { error } = await sb.from("moderation_reports").insert({
      reporter_user_id: user.id,
      target_type: input.targetType,
      target_id: input.targetId,
      reason: input.reason,
      details: input.details,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  const db = readLocalDb();
  db.moderationReports.unshift({
    id: newId(),
    reporterUserId: user.id,
    targetType: input.targetType,
    targetId: input.targetId,
    reason: input.reason,
    details: input.details,
    status: "open",
    resolutionNote: null,
    createdAt: new Date().toISOString(),
  });
  writeLocalDb(db);
  return NextResponse.json({ ok: true });
}

const resolveSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["investigating", "resolved", "dismissed"]),
  resolutionNote: z.string().trim().max(1000).optional(),
});

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const parsed = resolveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });
    const { error } = await sb
      .from("moderation_reports")
      .update({
        status: parsed.data.status,
        resolution_note: parsed.data.resolutionNote ?? null,
      })
      .eq("id", parsed.data.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  const db = readLocalDb();
  const rep = db.moderationReports.find((r) => r.id === parsed.data.id);
  if (!rep) return NextResponse.json({ error: "Not found" }, { status: 404 });
  rep.status = parsed.data.status;
  rep.resolutionNote = parsed.data.resolutionNote ?? null;
  writeLocalDb(db);
  return NextResponse.json({ ok: true });
}
