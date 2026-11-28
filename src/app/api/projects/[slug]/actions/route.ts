import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import {
  describeFailure,
  fetchGithubRepoIntel,
  verifyGithubRepoContribution,
} from "@/lib/github/client";
import { getServerLocale } from "@/lib/i18n/server";
import { newId, readLocalDb, writeLocalDb } from "@/lib/store/local-store";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

type Ctx = { params: Promise<{ slug: string }> };

const updatePostSchema = z.object({
  action: z.enum(["sync_github", "add_update", "link_contributor"]),
  title: z.string().trim().max(120).optional(),
  summary: z.string().trim().max(1000).optional(),
  developerUsername: z.string().trim().max(40).optional(),
  role: z.string().trim().max(40).optional(),
});

export async function POST(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const { slug } = await ctx.params;
  const locale = await getServerLocale();
  const body = await request.json().catch(() => null);
  const parsed = updatePostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const payload = parsed.data;

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    const admin = createAdminClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });

    const { data: proj } = await sb
      .from("projects")
      .select("id, slug, name, owner_user_id, github_repo_url, technologies")
      .eq("slug", slug)
      .maybeSingle();
    if (!proj) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    const isOwner = proj.owner_user_id === user.id || user.role === "admin";

    if (payload.action === "add_update") {
      if (!isOwner) return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
      if (!payload.title || payload.title.length < 2) {
        return NextResponse.json({ error: "Title is required" }, { status: 400 });
      }
      const { error } = await sb.from("project_updates").insert({
        project_id: proj.id,
        title: payload.title,
        summary: payload.summary ?? "",
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (payload.action === "sync_github") {
      if (!isOwner) return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
      const repoUrl = proj.github_repo_url as string | null;
      if (!repoUrl) {
        return NextResponse.json({ error: "Add a GitHub repository URL to this project first." }, { status: 400 });
      }
      const intelRes = await fetchGithubRepoIntel(repoUrl);
      if (!intelRes.ok) {
        return NextResponse.json({ error: describeFailure(intelRes, locale) }, { status: 400 });
      }
      const intel = intelRes.data;
      const mergedTech = [...new Set([...((proj.technologies as string[]) ?? []), ...intel.technologies])];
      await sb.from("projects").update({ technologies: mergedTech }).eq("id", proj.id);

      if (admin) {
        await admin.from("repositories").upsert(
          {
            github_id: intel.githubId,
            full_name: intel.fullName,
            owner_login: intel.ownerLogin,
            name: intel.name,
            description: intel.description,
            html_url: intel.htmlUrl,
            primary_language: intel.primaryLanguage,
            languages: intel.languages,
            stars: intel.stars,
            forks: intel.forks,
            is_fork: intel.isFork,
            pushed_at: intel.pushedAt,
            project_id: proj.id,
            fetched_at: intel.fetchedAt,
          },
          { onConflict: "github_id" },
        );
      }
      return NextResponse.json({ ok: true, syncedAt: intel.fetchedAt, stars: intel.stars });
    }

    if (payload.action === "link_contributor") {
      const handle = (payload.developerUsername ?? user.username).toLowerCase();
      const { data: devRow } = await sb
        .from("developer_profiles")
        .select("id, user_id, username, github_username")
        .eq("username", handle)
        .maybeSingle();
      if (!devRow) return NextResponse.json({ error: "Developer profile not found" }, { status: 404 });
      if (!isOwner && devRow.user_id !== user.id) {
        return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
      }

      let commits = 1;
      let verifiedRole = payload.role || "Contributor";
      if (proj.github_repo_url) {
        if (!devRow.github_username) {
          return NextResponse.json(
            { error: "Connect and sync a GitHub username first to verify repository contributions." },
            { status: 400 },
          );
        }
        const check = await verifyGithubRepoContribution(
          devRow.github_username as string,
          proj.github_repo_url as string,
        );
        if (!check.verified) {
          return NextResponse.json(
            {
              error:
                locale === "tr"
                  ? "Bu geliştiricinin proje GitHub deposuna doğrulanmış katkısı bulunamadı."
                  : "No verified GitHub contribution found for this user on the project's repository.",
            },
            { status: 400 },
          );
        }
        commits = check.commits;
        if (check.role === "owner") verifiedRole = "Core maintainer";
      }

      if (admin) {
        await admin.from("project_contributors").upsert(
          {
            project_id: proj.id,
            developer_id: devRow.id,
            role: verifiedRole,
            commits,
            since: new Date().toISOString(),
          },
          { onConflict: "project_id,developer_id" },
        );
      }
      return NextResponse.json({ ok: true });
    }
  }

  // Local persistent store
  const db = readLocalDb();
  const proj = db.projects.find((p) => p.slug === slug);
  if (!proj) return NextResponse.json({ error: "Project not found" }, { status: 404 });
  const isOwner = proj.ownerUserId === user.id || user.role === "admin";

  if (payload.action === "add_update") {
    if (!isOwner) return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
    if (!payload.title || payload.title.length < 2) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }
    proj.updates.unshift({
      id: newId(),
      date: new Date().toISOString(),
      title: payload.title,
      summary: payload.summary ?? "",
    });
    writeLocalDb(db);
    return NextResponse.json({ ok: true });
  }

  if (payload.action === "sync_github") {
    if (!isOwner) return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
    if (!proj.repoUrl) {
      return NextResponse.json({ error: "Add a GitHub repository URL first." }, { status: 400 });
    }
    const intelRes = await fetchGithubRepoIntel(proj.repoUrl);
    if (!intelRes.ok) {
      return NextResponse.json({ error: describeFailure(intelRes, locale) }, { status: 400 });
    }
    const intel = intelRes.data;
    proj.stars = intel.stars;
    proj.technologies = [...new Set([...proj.technologies, ...intel.technologies])];
    if (intel.activity.length > 0) proj.activity = intel.activity;
    proj.lastRepoSyncAt = intel.fetchedAt;

    for (const ghContrib of intel.contributors) {
      const matchedDev = db.developers.find(
        (d) => d.githubUsername?.toLowerCase() === ghContrib.login.toLowerCase(),
      );
      if (matchedDev) {
        if (!proj.contributors.includes(matchedDev.username)) {
          proj.contributors.push(matchedDev.username);
        }
        const existingC = matchedDev.contributions.find((c) => c.projectSlug === proj.slug);
        if (existingC) {
          existingC.commits = ghContrib.commits;
          existingC.lastAt = intel.pushedAt ?? intel.fetchedAt;
        } else {
          matchedDev.contributions.push({
            repo: intel.fullName,
            repoUrl: intel.htmlUrl,
            projectSlug: proj.slug,
            role: ghContrib.login.toLowerCase() === intel.ownerLogin.toLowerCase() ? "Core maintainer" : "Contributor",
            commits: ghContrib.commits,
            pullRequests: 0,
            since: intel.pushedAt ?? intel.fetchedAt,
            lastAt: intel.pushedAt ?? intel.fetchedAt,
          });
        }
      }
    }
    writeLocalDb(db);
    return NextResponse.json({ ok: true, syncedAt: intel.fetchedAt, stars: intel.stars });
  }

  if (payload.action === "link_contributor") {
    const handle = (payload.developerUsername || user.username).toLowerCase();
    const dev = db.developers.find((d) => d.username.toLowerCase() === handle);
    if (!dev) return NextResponse.json({ error: "Developer profile not found" }, { status: 404 });
    if (!isOwner && dev.userId !== user.id) {
      return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
    }

    let commits = 1;
    let verifiedRole = payload.role || "Contributor";
    if (proj.repoUrl) {
      if (!dev.githubUsername) {
        return NextResponse.json(
          {
            error:
              locale === "tr"
                ? "Katkı doğrulaması için önce geliştirici profiline GitHub hesabını bağlayın."
                : "Connect a GitHub account to the developer profile first to verify repository contributions.",
          },
          { status: 400 },
        );
      }
      const check = await verifyGithubRepoContribution(dev.githubUsername, proj.repoUrl);
      if (!check.verified) {
        return NextResponse.json(
          {
            error:
              locale === "tr"
                ? "Bu geliştiricinin proje GitHub deposuna doğrulanmış katkısı bulunamadı."
                : "No verified GitHub contribution found for this developer on the project's repository.",
          },
          { status: 400 },
        );
      }
      commits = check.commits;
      if (check.role === "owner") verifiedRole = "Core maintainer";
    }

    if (!proj.contributors.includes(dev.username)) {
      proj.contributors.push(dev.username);
    }
    if (!dev.contributions.some((c) => c.projectSlug === proj.slug)) {
      dev.contributions.push({
        repo: proj.repoUrl || proj.name,
        repoUrl: proj.repoUrl || `/projects/${proj.slug}`,
        projectSlug: proj.slug,
        role: verifiedRole,
        commits,
        pullRequests: 0,
        since: new Date().toISOString(),
        lastAt: new Date().toISOString(),
      });
    }
    writeLocalDb(db);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
