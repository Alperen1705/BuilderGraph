import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { describeFailure, fetchGithubDeveloper, parseGithubRepoFullName, usernameSchema } from "@/lib/github/client";
import { getServerLocale } from "@/lib/i18n/server";
import { readLocalDb, writeLocalDb } from "@/lib/store/local-store";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const locale = await getServerLocale();
  const body = await request.json().catch(() => ({}));
  const requestedUsername =
    typeof body.githubUsername === "string" && body.githubUsername.trim()
      ? body.githubUsername.trim()
      : user.githubUsername ?? "";

  const parsed = usernameSchema.safeParse(requestedUsername);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid GitHub username" },
      { status: 400 },
    );
  }

  const ghRes = await fetchGithubDeveloper(parsed.data);
  if (!ghRes.ok) {
    const status = ghRes.reason === "not_found" ? 404 : ghRes.reason === "rate_limited" ? 429 : 502;
    return NextResponse.json({ error: describeFailure(ghRes, locale) }, { status });
  }

  const gh = ghRes.data;
  const syncedAt = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    const admin = createAdminClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });

    const { data: prof } = await sb
      .from("developer_profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!prof) {
      return NextResponse.json({ error: "Create or save your developer profile first." }, { status: 400 });
    }
    const devId = prof.id as string;

    // Server-managed columns require service-role client when RLS column grants are enforced
    const writer = admin ?? sb;
    await writer
      .from("developer_profiles")
      .update({
        github_username: gh.username,
        followers: gh.followers,
        public_repos: gh.publicRepos,
        languages: gh.languages,
        language_tags: gh.languages.map((l) => l.name.toLowerCase()),
        last_active_at: gh.lastActiveAt,
        github_synced_at: syncedAt,
      })
      .eq("id", devId);

    if (admin) {
      await admin
        .from("developer_skills")
        .delete()
        .eq("developer_id", devId)
        .eq("source", "github_inferred");
      if (gh.inferredSkills.length > 0) {
        await admin.from("developer_skills").insert(
          gh.inferredSkills.map((s) => ({
            developer_id: devId,
            skill: s.name,
            source: "github_inferred",
            evidence: [s.evidence],
          })),
        );
      }
    }

    return NextResponse.json({
      ok: true,
      githubSyncedAt: syncedAt,
      githubUsername: gh.username,
      inferredSkills: gh.inferredSkills,
      languages: gh.languages,
      publicRepos: gh.publicRepos,
      followers: gh.followers,
    });
  }

  // Local persistent store
  const db = readLocalDb();
  const conflict = db.users.find(
    (u) => u.id !== user.id && u.githubUsername?.toLowerCase() === gh.username.toLowerCase(),
  );
  if (conflict) {
    return NextResponse.json(
      { error: "This GitHub account is already linked to another BuilderGraph profile." },
      { status: 409 },
    );
  }

  const u = db.users.find((x) => x.id === user.id);
  if (u) {
    u.githubUsername = gh.username;
    if (!u.avatarUrl && gh.avatarUrl) u.avatarUrl = gh.avatarUrl;
    u.updatedAt = syncedAt;
  }

  const dev = db.developers.find((d) => d.userId === user.id);
  if (dev) {
    dev.githubUsername = gh.username;
    dev.githubUrl = gh.githubUrl;
    if (!dev.avatarUrl && gh.avatarUrl) dev.avatarUrl = gh.avatarUrl;
    if (!dev.bio && gh.bio) dev.bio = gh.bio;
    dev.inferredSkills = gh.inferredSkills;
    dev.languages = gh.languages;
    dev.repositories = gh.repositories;
    dev.followers = gh.followers;
    dev.publicRepos = gh.publicRepos;
    dev.lastActiveAt = gh.lastActiveAt ?? syncedAt;
    dev.githubSyncedAt = syncedAt;
    for (const eco of gh.ecosystems) {
      if (!dev.ecosystems.includes(eco)) dev.ecosystems.push(eco);
    }

    // Match repositories/contributions against tracked projects ONLY when repo full_name matches!
    const projectRepoMap = new Map<string, string>();
    for (const p of db.projects) {
      const fn = parseGithubRepoFullName(p.repoUrl);
      if (fn) projectRepoMap.set(fn.toLowerCase(), p.slug);
    }

    const mergedContribs = gh.contributions.map((c) => {
      const matchedSlug = projectRepoMap.get(c.repo.toLowerCase());
      return matchedSlug ? { ...c, projectSlug: matchedSlug } : c;
    });
    // Also check owned repos that match a tracked project
    for (const r of dev.repositories) {
      const matchedSlug = projectRepoMap.get(r.fullName.toLowerCase());
      if (matchedSlug) {
        r.projectSlug = matchedSlug;
        if (!mergedContribs.some((c) => c.projectSlug === matchedSlug)) {
          mergedContribs.push({
            repo: r.fullName,
            repoUrl: r.url,
            projectSlug: matchedSlug,
            role: "Owner",
            commits: 1,
            pullRequests: 0,
            since: r.pushedAt ?? syncedAt,
            lastAt: r.pushedAt ?? syncedAt,
          });
        }
      }
    }
    dev.contributions = mergedContribs;
    for (const c of mergedContribs) {
      if (!c.projectSlug) continue;
      const proj = db.projects.find((p) => p.slug === c.projectSlug);
      if (proj && !proj.contributors.includes(dev.username)) {
        proj.contributors.push(dev.username);
      }
    }
  }

  writeLocalDb(db);
  return NextResponse.json({
    ok: true,
    githubSyncedAt: syncedAt,
    githubUsername: gh.username,
    inferredSkills: gh.inferredSkills,
    languages: gh.languages,
    publicRepos: gh.publicRepos,
    followers: gh.followers,
  });
}
