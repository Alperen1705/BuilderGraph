import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { newId, readLocalDb, writeLocalDb } from "@/lib/store/local-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const createRecordSchema = z.object({
  projectSlug: z.string().min(1),
  providerName: z.string().trim().min(2).max(100),
  fundingType: z
    .enum(["grant", "hackathon", "ecosystem_fund", "sponsorship", "bounty", "accelerator"])
    .default("grant"),
  exactAmount: z.number().min(0).nullable().optional(),
  amountRangeMin: z.number().min(0).nullable().optional(),
  amountRangeMax: z.number().min(0).nullable().optional(),
  currency: z.enum(["USD", "USDC", "SOL"]).default("USDC"),
  discloseExactAmount: z.boolean().default(false),
  ownerApprovedPublic: z.boolean().default(false),
  fundedAt: z.string().default(() => new Date().toISOString().slice(0, 10)),
  fundingPurpose: z.string().trim().max(1500).default(""),
  fundingStatus: z.enum(["committed", "in_progress", "milestone_based", "completed"]).default("committed"),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = createRecordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid record" }, { status: 400 });
  }
  const input = parsed.data;

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });

    const { data: proj } = await sb
      .from("projects")
      .select("id, owner_user_id")
      .eq("slug", input.projectSlug)
      .maybeSingle();
    if (!proj || (proj.owner_user_id !== user.id && user.role !== "admin")) {
      return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
    }

    const { error } = await sb.from("project_funding_records").insert({
      project_id: proj.id,
      provider_name: input.providerName,
      funding_type: input.fundingType,
      exact_amount: input.exactAmount ?? null,
      amount_range_min: input.amountRangeMin ?? null,
      amount_range_max: input.amountRangeMax ?? null,
      currency: input.currency,
      disclose_exact_amount: input.discloseExactAmount,
      owner_approved_public: input.ownerApprovedPublic,
      funded_at: input.fundedAt,
      funding_purpose: input.fundingPurpose,
      funding_status: input.fundingStatus,
      is_verified_provider: false,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  const db = readLocalDb();
  const proj = db.projects.find((p) => p.slug === input.projectSlug);
  if (!proj || (proj.ownerUserId !== user.id && user.role !== "admin")) {
    return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
  }

  db.fundingRecords.unshift({
    id: newId(),
    projectId: proj.id ?? proj.slug,
    projectSlug: proj.slug,
    projectName: proj.name,
    projectCategory: proj.category,
    projectEcosystem: proj.ecosystem,
    providerName: input.providerName,
    fundingType: input.fundingType,
    exactAmount: input.exactAmount ?? null,
    amountRangeMin: input.amountRangeMin ?? null,
    amountRangeMax: input.amountRangeMax ?? null,
    currency: input.currency,
    discloseExactAmount: input.discloseExactAmount,
    ownerApprovedPublic: input.ownerApprovedPublic,
    fundedAt: input.fundedAt,
    fundingPurpose: input.fundingPurpose,
    fundingStatus: input.fundingStatus,
    isVerifiedProvider: false,
    milestones: [],
    source: "local",
  });
  writeLocalDb(db);
  return NextResponse.json({ ok: true });
}

const patchRecordSchema = z.object({
  id: z.string().min(1),
  ownerApprovedPublic: z.boolean(),
  discloseExactAmount: z.boolean(),
});

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = patchRecordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });
    const { error } = await sb
      .from("project_funding_records")
      .update({
        owner_approved_public: parsed.data.ownerApprovedPublic,
        disclose_exact_amount: parsed.data.discloseExactAmount,
      })
      .eq("id", parsed.data.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 403 });
    return NextResponse.json({ ok: true });
  }

  const db = readLocalDb();
  const rec = db.fundingRecords.find((r) => r.id === parsed.data.id);
  if (!rec) return NextResponse.json({ error: "Record not found" }, { status: 404 });
  const proj = db.projects.find((p) => p.slug === rec.projectSlug || p.id === rec.projectId);
  if ((!proj || proj.ownerUserId !== user.id) && user.role !== "admin") {
    return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
  }
  rec.ownerApprovedPublic = parsed.data.ownerApprovedPublic;
  rec.discloseExactAmount = parsed.data.discloseExactAmount;
  writeLocalDb(db);
  return NextResponse.json({ ok: true });
}
