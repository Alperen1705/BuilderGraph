import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { readLocalDb, writeLocalDb } from "@/lib/store/local-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { projectInputSchema } from "../route";

type Ctx = { params: Promise<{ slug: string }> };

export async function PUT(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const { slug } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = projectInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid project data" },
      { status: 400 },
    );
  }
  const input = parsed.data;

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });

    const { data: existing } = await sb
      .from("projects")
      .select("id, owner_user_id")
      .eq("slug", slug)
      .maybeSingle();
    if (!existing) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    if (existing.owner_user_id !== user.id && user.role !== "admin") {
      return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
    }

    const { data: ecoRow } = await sb
      .from("ecosystems")
      .select("id")
      .eq("slug", input.ecosystem)
      .maybeSingle();

    const fullDescription = input.about || input.description;
    const { error } = await sb
      .from("projects")
      .update({
        name: input.name,
        description: fullDescription.slice(0, 2000),
        ecosystem_id: ecoRow?.id,
        category: input.category,
        status: input.status,
        development_stage: input.stage,
        github_repo_url: input.repoUrl || null,
        website_url: input.website || null,
        technologies: input.technologies,
      })
      .eq("id", existing.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, slug });
  }

  const db = readLocalDb();
  const proj = db.projects.find((p) => p.slug === slug);
  if (!proj) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  if (proj.ownerUserId !== user.id && user.role !== "admin") {
    return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
  }

  proj.name = input.name;
  proj.description = input.description;
  proj.about = input.about || input.description;
  proj.ecosystem = input.ecosystem;
  proj.category = input.category;
  proj.status = input.status;
  proj.stage = input.stage;
  proj.repoUrl = input.repoUrl;
  proj.website = input.website;
  proj.technologies = input.technologies;

  writeLocalDb(db);
  return NextResponse.json({ ok: true, slug: proj.slug });
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const { slug } = await ctx.params;

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });

    const { data: existing } = await sb
      .from("projects")
      .select("id, owner_user_id")
      .eq("slug", slug)
      .maybeSingle();
    if (!existing) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    if (existing.owner_user_id !== user.id && user.role !== "admin") {
      return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
    }

    const { error } = await sb.from("projects").delete().eq("id", existing.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  const db = readLocalDb();
  const idx = db.projects.findIndex((p) => p.slug === slug);
  if (idx === -1) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  if (db.projects[idx]!.ownerUserId !== user.id && user.role !== "admin") {
    return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
  }

  db.projects.splice(idx, 1);
  for (const d of db.developers) {
    d.contributions = d.contributions.filter((c) => c.projectSlug !== slug);
  }
  writeLocalDb(db);
  return NextResponse.json({ ok: true });
}
