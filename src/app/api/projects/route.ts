import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { fetchGithubRepoIntel, verifyGithubRepoContribution } from "@/lib/github/client";
import { newId, readLocalDb, slugify, writeLocalDb } from "@/lib/store/local-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const projectInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,58}$/)
    .optional(),
  description: z.string().trim().min(4).max(400),
  about: z.string().trim().max(2000).default(""),
  ecosystem: z.string().trim().min(2).max(40).default("solana"),
  category: z.string().trim().min(2).max(40),
  status: z.enum(["active", "building", "maintenance", "archived"]).default("active"),
  stage: z.enum(["idea", "mvp", "testnet", "mainnet", "growth"]).default("mvp"),
  repoUrl: z
    .string()
    .trim()
    .max(300)
    .refine(
      (v) => v === "" || /^https?:\/\/github\.com\/[^/]+\/[^/]+/.test(v),
      "Enter a valid https://github.com/owner/repo URL",
    )
    .default(""),
  website: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || /^https?:\/\//.test(v), "Enter a valid http(s) URL")
    .default(""),
  technologies: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = projectInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid project data" },
      { status: 400 },
    );
  }
  const input = parsed.data;
  const baseSlug = input.slug || slugify(input.name);
  const fullDescription = input.about ? `${input.description}\n\n${input.about}` : input.description;

  // Optionally enrich with GitHub repo intelligence when a repo URL is supplied
  const repoIntel = input.repoUrl ? await fetchGithubRepoIntel(input.repoUrl) : null;
  const mergedTech = [
    ...new Set([
      ...input.technologies,
      ...(repoIntel && repoIntel.ok ? repoIntel.data.technologies : []),
    ]),
  ];

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });

    const { data: ecoRow } = await sb
      .from("ecosystems")
      .select("id")
      .eq("slug", input.ecosystem)
      .maybeSingle();
    if (!ecoRow) {
      return NextResponse.json({ error: "Unsupported ecosystem" }, { status: 400 });
    }

    const { data: slugTaken } = await sb
      .from("projects")
      .select("id")
      .eq("slug", baseSlug)
      .maybeSingle();
    const finalSlug = slugTaken ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;

    const { data: created, error } = await sb
      .from("projects")
      .insert({
        slug: finalSlug,
        name: input.name,
        description: fullDescription.slice(0, 2000),
        ecosystem_id: ecoRow.id,
        category: input.category,
        status: input.status,
        development_stage: input.stage,
        github_repo_url: input.repoUrl || null,
        website_url: input.website || null,
        technologies: mergedTech,
        owner_user_id: user.id,
      })
      .select("id, slug")
      .single();

    if (error || !created) {
      return NextResponse.json({ error: error?.message ?? "Failed to create project" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, slug: created.slug, id: created.id });
  }

  // Local persistent store
  const db = readLocalDb();
  const finalSlug = db.projects.some((p) => p.slug === baseSlug)
    ? `${baseSlug}-${Date.now().toString(36).slice(-4)}`
    : baseSlug;

  const contributors: string[] = [];
  const creatorDev = db.developers.find((d) => d.userId === user.id);

  // Only list creator as a repository contributor if they have no external repo URL OR their GitHub contribution is verified!
  if (creatorDev) {
    if (!input.repoUrl) {
      contributors.push(creatorDev.username);
    } else if (creatorDev.githubUsername) {
      const check = await verifyGithubRepoContribution(creatorDev.githubUsername, input.repoUrl);
      if (check.verified) {
        contributors.push(creatorDev.username);
        if (!creatorDev.contributions.some((c) => c.projectSlug === finalSlug)) {
          creatorDev.contributions.push({
            repo: repoIntel && repoIntel.ok ? repoIntel.data.fullName : input.name,
            repoUrl: input.repoUrl,
            projectSlug: finalSlug,
            role: check.role === "owner" ? "Owner" : "Contributor",
            commits: check.commits,
            pullRequests: 0,
            since: new Date().toISOString(),
            lastAt: new Date().toISOString(),
          });
        }
      }
    }
  }

  // Also link any existing registered developers whose githubUsername appears in the repo's contributors
  if (repoIntel && repoIntel.ok) {
    for (const ghContrib of repoIntel.data.contributors) {
      const matchedDev = db.developers.find(
        (d) => d.githubUsername?.toLowerCase() === ghContrib.login.toLowerCase(),
      );
      if (matchedDev && !contributors.includes(matchedDev.username)) {
        contributors.push(matchedDev.username);
      }
    }
  }

  const projectId = newId();
  db.projects.unshift({
    id: projectId,
    ownerUserId: user.id,
    slug: finalSlug,
    name: input.name,
    description: input.description,
    about: input.about || input.description,
    ecosystem: input.ecosystem,
    category: input.category,
    status: input.status,
    stage: input.stage,
    repoUrl: input.repoUrl,
    website: input.website,
    technologies: mergedTech,
    activity: repoIntel && repoIntel.ok ? repoIntel.data.activity : [],
    updates: [],
    contributors,
    stars: repoIntel && repoIntel.ok ? repoIntel.data.stars : 0,
    lastRepoSyncAt: repoIntel && repoIntel.ok ? repoIntel.data.fetchedAt : null,
    source: "local",
  });

  writeLocalDb(db);
  return NextResponse.json({ ok: true, slug: finalSlug, id: projectId });
}
