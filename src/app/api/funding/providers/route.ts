import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { newId, readLocalDb, slugify, writeLocalDb } from "@/lib/store/local-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const providerSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(100),
  providerType: z
    .enum(["dao", "foundation", "vc", "corporate", "accelerator", "community"])
    .default("foundation"),
  description: z.string().trim().max(2000).default(""),
  websiteUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || /^https?:\/\//.test(v), "Enter a valid http(s) URL")
    .default(""),
  ecosystems: z.array(z.string().trim().min(1)).max(10).default(["solana"]),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = providerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid provider details" },
      { status: 400 },
    );
  }
  const input = parsed.data;
  const slug = slugify(input.name);

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });

    if (user.role !== "admin" && user.role !== "funding_provider") {
      await sb.rpc("set_own_account_role", { next_role: "funding_provider" });
    }

    if (input.id) {
      const { error } = await sb
        .from("funding_providers")
        .update({
          name: input.name,
          provider_type: input.providerType,
          description: input.description,
          website_url: input.websiteUrl || null,
          ecosystem_slugs: input.ecosystems,
        })
        .eq("id", input.id)
        .eq("owner_user_id", user.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    const { data, error } = await sb
      .from("funding_providers")
      .insert({
        owner_user_id: user.id,
        slug: `${slug}-${Date.now().toString(36).slice(-4)}`,
        name: input.name,
        provider_type: input.providerType,
        description: input.description,
        website_url: input.websiteUrl || null,
        ecosystem_slugs: input.ecosystems,
      })
      .select("id, slug")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message ?? "Failed to save provider" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, id: data.id, slug: data.slug });
  }

  const db = readLocalDb();
  const u = db.users.find((x) => x.id === user.id);
  if (u && u.role !== "admin") {
    u.role = "funding_provider";
    u.updatedAt = new Date().toISOString();
  }

  const existing = input.id
    ? db.fundingProviders.find((p) => p.id === input.id && p.ownerUserId === user.id)
    : db.fundingProviders.find((p) => p.ownerUserId === user.id);

  if (existing) {
    existing.name = input.name;
    existing.providerType = input.providerType;
    existing.description = input.description;
    existing.websiteUrl = input.websiteUrl;
    existing.ecosystems = input.ecosystems;
    writeLocalDb(db);
    return NextResponse.json({ ok: true, id: existing.id, slug: existing.slug });
  }

  const uniqueSlug = db.fundingProviders.some((p) => p.slug === slug)
    ? `${slug}-${Date.now().toString(36).slice(-4)}`
    : slug;

  const created = {
    id: newId(),
    ownerUserId: user.id,
    slug: uniqueSlug,
    name: input.name,
    providerType: input.providerType,
    description: input.description,
    websiteUrl: input.websiteUrl,
    logoUrl: null,
    ecosystems: input.ecosystems,
    isVerified: false, // Unverified until reviewed by moderation/admin
    verificationNote: null,
    createdAt: new Date().toISOString(),
    source: "local" as const,
  };
  db.fundingProviders.push(created);
  writeLocalDb(db);
  return NextResponse.json({ ok: true, id: created.id, slug: created.slug });
}
