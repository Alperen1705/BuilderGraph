import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { newId, readLocalDb, slugify, writeLocalDb } from "@/lib/store/local-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const createOppSchema = z.object({
  id: z.string().optional(),
  providerId: z.string().min(1),
  title: z.string().trim().min(3).max(140),
  summary: z.string().trim().min(4).max(400),
  description: z.string().trim().min(10).max(6000),
  fundingType: z.enum([
    "grant",
    "hackathon",
    "ecosystem_fund",
    "sponsorship",
    "bounty",
    "accelerator",
  ]),
  ecosystems: z.array(z.string().trim().min(1)).min(1).max(10),
  categories: z.array(z.string().trim().min(1)).min(1).max(10),
  minAmount: z.number().min(0).nullable().optional(),
  maxAmount: z.number().min(0).nullable().optional(),
  currency: z.enum(["USD", "USDC", "SOL"]).default("USDC"),
  deadline: z.string().nullable().optional(),
  requiredStage: z.enum(["any", "idea", "mvp", "testnet", "mainnet", "growth"]).default("any"),
  eligibility: z.string().trim().max(2000).default(""),
  officialUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || /^https?:\/\//.test(v), "Enter a valid http(s) URL")
    .default(""),
  status: z.enum(["open", "upcoming", "paused", "closed"]).default("open"),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = createOppSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid opportunity data" },
      { status: 400 },
    );
  }
  const input = parsed.data;
  if (
    input.minAmount !== null &&
    input.minAmount !== undefined &&
    input.maxAmount !== null &&
    input.maxAmount !== undefined &&
    input.maxAmount < input.minAmount
  ) {
    return NextResponse.json(
      { error: "Maximum amount must be greater than or equal to minimum amount." },
      { status: 400 },
    );
  }

  const baseSlug = slugify(input.title);

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });

    const { data: prov } = await sb
      .from("funding_providers")
      .select("id, owner_user_id, is_verified")
      .eq("id", input.providerId)
      .maybeSingle();
    if (!prov || (prov.owner_user_id !== user.id && user.role !== "admin")) {
      return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
    }

    const finalSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    const { data, error } = await sb
      .from("funding_opportunities")
      .insert({
        provider_id: prov.id,
        slug: finalSlug,
        title: input.title,
        summary: input.summary,
        description: input.description,
        funding_type: input.fundingType,
        ecosystem_slugs: input.ecosystems,
        categories: input.categories,
        min_amount: input.minAmount ?? null,
        max_amount: input.maxAmount ?? null,
        currency: input.currency,
        deadline: input.deadline ? new Date(input.deadline).toISOString() : null,
        required_stage: input.requiredStage,
        eligibility: input.eligibility,
        official_url: input.officialUrl || null,
        status: input.status,
        created_by: user.id,
      })
      .select("id, slug")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message ?? "Failed to publish opportunity" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, id: data.id, slug: data.slug });
  }

  // Local persistent store
  const db = readLocalDb();
  const prov = db.fundingProviders.find((p) => p.id === input.providerId);
  if (!prov || (prov.ownerUserId !== user.id && user.role !== "admin")) {
    return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
  }

  const finalSlug = db.fundingOpportunities.some((o) => o.slug === baseSlug)
    ? `${baseSlug}-${Date.now().toString(36).slice(-4)}`
    : baseSlug;

  const created = {
    id: newId(),
    providerId: prov.id,
    providerName: prov.name,
    providerSlug: prov.slug,
    providerType: prov.providerType,
    providerVerified: prov.isVerified,
    slug: finalSlug,
    title: input.title,
    summary: input.summary,
    description: input.description,
    fundingType: input.fundingType,
    ecosystems: input.ecosystems,
    categories: input.categories,
    minAmount: input.minAmount ?? null,
    maxAmount: input.maxAmount ?? null,
    currency: input.currency,
    deadline: input.deadline ? new Date(input.deadline).toISOString() : null,
    requiredStage: input.requiredStage,
    eligibility: input.eligibility,
    officialUrl: input.officialUrl,
    status: input.status,
    isVerified: prov.isVerified,
    createdBy: user.id,
    createdAt: new Date().toISOString(),
    source: "local" as const,
  };
  db.fundingOpportunities.unshift(created);
  writeLocalDb(db);
  return NextResponse.json({ ok: true, id: created.id, slug: created.slug });
}

const statusPatchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["open", "upcoming", "paused", "closed"]),
});

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = statusPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });
    const { error } = await sb
      .from("funding_opportunities")
      .update({ status: parsed.data.status })
      .eq("id", parsed.data.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  const db = readLocalDb();
  const opp = db.fundingOpportunities.find((o) => o.id === parsed.data.id);
  if (!opp) return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
  const prov = db.fundingProviders.find((p) => p.id === opp.providerId);
  if ((!prov || prov.ownerUserId !== user.id) && user.role !== "admin") {
    return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
  }
  opp.status = parsed.data.status;
  writeLocalDb(db);
  return NextResponse.json({ ok: true });
}
