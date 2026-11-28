import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { DEMO_FUNDING_OPPORTUNITIES } from "@/lib/demo/funding-demo";
import { newId, readLocalDb, writeLocalDb } from "@/lib/store/local-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const teamMemberSchema = z.object({
  name: z.string().trim().min(1).max(80),
  role: z.string().trim().min(1).max(80),
  github: z.string().trim().max(40).optional(),
});

const milestoneInputSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(2000).default(""),
  targetDate: z.string().nullable().optional(),
  amount: z.number().min(0).nullable().optional(),
});

const saveAppSchema = z.object({
  id: z.string().optional(),
  opportunityId: z.string().min(1),
  projectId: z.string().nullable().optional(),
  projectSlug: z.string().nullable().optional(),
  projectName: z.string().trim().min(2).max(100),
  projectDescription: z.string().trim().min(4).max(4000),
  ecosystem: z.string().trim().min(2).max(40),
  category: z.string().trim().min(2).max(40),
  githubRepoUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || /^https?:\/\//.test(v), "Enter a valid http(s) URL")
    .default(""),
  websiteUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || /^https?:\/\//.test(v), "Enter a valid http(s) URL")
    .default(""),
  teamMembers: z.array(teamMemberSchema).max(20).default([]),
  developmentStage: z.enum(["idea", "mvp", "testnet", "mainnet", "growth"]).default("mvp"),
  requestedAmount: z.number().min(0),
  currency: z.enum(["USD", "USDC", "SOL"]).default("USDC"),
  fundingPurpose: z.string().trim().max(3000).default(""),
  roadmap: z.string().trim().max(4000).default(""),
  milestones: z.array(milestoneInputSchema).max(12).default([]),
  publicOptIn: z.boolean().default(false),
  discloseExactAmount: z.boolean().default(false),
  submit: z.boolean().default(false),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = saveAppSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid application form" },
      { status: 400 },
    );
  }
  const input = parsed.data;
  const now = new Date().toISOString();
  const nextStatus = input.submit ? "submitted" : "draft";

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });

    if (input.opportunityId.startsWith("demo-")) {
      return NextResponse.json(
        { error: "Demo showcase listings cannot receive live Supabase applications. Apply to a real published opportunity." },
        { status: 400 },
      );
    }

    const rowData = {
      opportunity_id: input.opportunityId,
      applicant_user_id: user.id,
      project_id: input.projectId || null,
      project_name: input.projectName,
      project_description: input.projectDescription,
      ecosystem_slug: input.ecosystem,
      category: input.category,
      github_repo_url: input.githubRepoUrl || null,
      website_url: input.websiteUrl || null,
      team_members: input.teamMembers,
      development_stage: input.developmentStage,
      requested_amount: input.requestedAmount,
      currency: input.currency,
      funding_purpose: input.fundingPurpose,
      roadmap: input.roadmap,
      status: nextStatus,
      public_opt_in: input.publicOptIn,
      disclose_exact_amount: input.discloseExactAmount,
      submitted_at: input.submit ? now : null,
    };

    let appId = input.id;
    if (appId) {
      const { error } = await sb
        .from("funding_applications")
        .update(rowData)
        .eq("id", appId)
        .eq("applicant_user_id", user.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    } else {
      const { data, error } = await sb
        .from("funding_applications")
        .insert(rowData)
        .select("id")
        .single();
      if (error || !data) {
        return NextResponse.json({ error: error?.message ?? "Could not save application" }, { status: 400 });
      }
      appId = data.id as string;
    }

    await sb.from("funding_milestones").delete().eq("application_id", appId);
    if (input.milestones.length > 0) {
      await sb.from("funding_milestones").insert(
        input.milestones.map((m) => ({
          application_id: appId,
          title: m.title,
          description: m.description,
          target_date: m.targetDate || null,
          amount: m.amount ?? null,
          currency: input.currency,
        })),
      );
    }

    return NextResponse.json({ ok: true, id: appId, status: nextStatus });
  }

  // Local persistent store
  const db = readLocalDb();
  const opp =
    db.fundingOpportunities.find((o) => o.id === input.opportunityId || o.slug === input.opportunityId) ??
    DEMO_FUNDING_OPPORTUNITIES.find((o) => o.id === input.opportunityId || o.slug === input.opportunityId);
  if (!opp) {
    return NextResponse.json({ error: "Funding opportunity not found" }, { status: 404 });
  }

  const milestones = input.milestones.map((m) => ({
    id: m.id ?? newId(),
    applicationId: input.id ?? "",
    title: m.title,
    description: m.description,
    targetDate: m.targetDate ?? null,
    amount: m.amount ?? null,
    currency: input.currency,
    status: "pending" as const,
    createdAt: now,
  }));

  if (input.id) {
    const existing = db.fundingApplications.find((a) => a.id === input.id);
    if (!existing || existing.applicantUserId !== user.id) {
      return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
    }
    if (existing.status !== "draft" && existing.status !== "submitted") {
      return NextResponse.json({ error: "Locked applications cannot be edited." }, { status: 400 });
    }
    existing.projectId = input.projectId ?? null;
    existing.projectSlug = input.projectSlug ?? null;
    existing.projectName = input.projectName;
    existing.projectDescription = input.projectDescription;
    existing.ecosystem = input.ecosystem;
    existing.category = input.category;
    existing.githubRepoUrl = input.githubRepoUrl;
    existing.websiteUrl = input.websiteUrl;
    existing.teamMembers = input.teamMembers;
    existing.developmentStage = input.developmentStage;
    existing.requestedAmount = input.requestedAmount;
    existing.currency = input.currency;
    existing.fundingPurpose = input.fundingPurpose;
    existing.roadmap = input.roadmap;
    existing.publicOptIn = input.publicOptIn;
    existing.discloseExactAmount = input.discloseExactAmount;
    existing.milestones = milestones.map((m) => ({ ...m, applicationId: existing.id }));
    if (input.submit && existing.status === "draft") {
      existing.status = "submitted";
      existing.submittedAt = now;
    }
    existing.updatedAt = now;
    writeLocalDb(db);
    return NextResponse.json({ ok: true, id: existing.id, status: existing.status });
  }

  const appId = newId();
  const created = {
    id: appId,
    opportunityId: opp.id,
    opportunitySlug: opp.slug,
    opportunityTitle: opp.title,
    providerName: opp.providerName,
    applicantUserId: user.id,
    applicantUsername: user.username,
    projectId: input.projectId ?? null,
    projectSlug: input.projectSlug ?? null,
    projectName: input.projectName,
    projectDescription: input.projectDescription,
    ecosystem: input.ecosystem,
    category: input.category,
    githubRepoUrl: input.githubRepoUrl,
    websiteUrl: input.websiteUrl,
    teamMembers: input.teamMembers,
    developmentStage: input.developmentStage,
    requestedAmount: input.requestedAmount,
    currency: input.currency,
    fundingPurpose: input.fundingPurpose,
    roadmap: input.roadmap,
    status: nextStatus as "draft" | "submitted",
    publicOptIn: input.publicOptIn,
    discloseExactAmount: input.discloseExactAmount,
    decisionNote: null,
    documents: [],
    milestones: milestones.map((m) => ({ ...m, applicationId: appId })),
    reviews: [],
    submittedAt: input.submit ? now : null,
    reviewedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  db.fundingApplications.unshift(created);
  writeLocalDb(db);
  return NextResponse.json({ ok: true, id: appId, status: created.status });
}

const providerActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_status"),
    applicationId: z.string().min(1),
    status: z.enum(["under_review", "approved", "rejected", "funded"]),
    decisionNote: z.string().trim().max(1000).optional(),
  }),
  z.object({
    action: z.literal("save_review"),
    applicationId: z.string().min(1),
    technicalScore: z.number().int().min(1).max(5),
    teamScore: z.number().int().min(1).max(5),
    ecosystemFitScore: z.number().int().min(1).max(5),
    notes: z.string().trim().max(3000).default(""),
    recommendation: z.enum(["approve", "revise", "reject"]),
  }),
  z.object({
    action: z.literal("applicant_transparency"),
    applicationId: z.string().min(1),
    publicOptIn: z.boolean(),
    discloseExactAmount: z.boolean(),
  }),
  z.object({
    action: z.literal("update_milestone"),
    applicationId: z.string().min(1),
    milestoneId: z.string().min(1),
    status: z.enum(["pending", "in_progress", "submitted", "verified", "completed"]),
  }),
]);

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = providerActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }
  const payload = parsed.data;
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });

    if (payload.action === "applicant_transparency") {
      const { error } = await sb
        .from("funding_applications")
        .update({
          public_opt_in: payload.publicOptIn,
          disclose_exact_amount: payload.discloseExactAmount,
        })
        .eq("id", payload.applicationId)
        .eq("applicant_user_id", user.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      await sb
        .from("project_funding_records")
        .update({
          owner_approved_public: payload.publicOptIn,
          disclose_exact_amount: payload.discloseExactAmount,
        })
        .eq("application_id", payload.applicationId);

      return NextResponse.json({ ok: true });
    }

    if (payload.action === "update_status") {
      const { data: updated, error } = await sb
        .from("funding_applications")
        .update({
          status: payload.status,
          decision_note: payload.decisionNote ?? null,
          reviewed_at: now,
        })
        .eq("id", payload.applicationId)
        .select(
          "id, project_id, requested_amount, currency, funding_purpose, public_opt_in, disclose_exact_amount, funding_opportunities ( provider_id, funding_type, min_amount, max_amount, funding_providers ( name, is_verified ) )",
        )
        .single();
      if (error || !updated) {
        return NextResponse.json({ error: error?.message ?? "Unauthorized or not found" }, { status: 403 });
      }

      if (payload.status === "funded" && updated.project_id) {
        const oppRel = updated.funding_opportunities as unknown as {
          provider_id: string;
          funding_type: string;
          min_amount: number | null;
          max_amount: number | null;
          funding_providers: { name: string; is_verified: boolean } | null;
        } | null;

        await sb.from("project_funding_records").upsert(
          {
            project_id: updated.project_id,
            provider_id: oppRel?.provider_id ?? null,
            application_id: updated.id,
            provider_name: oppRel?.funding_providers?.name ?? "Funding Provider",
            funding_type: oppRel?.funding_type ?? "grant",
            exact_amount: updated.requested_amount,
            amount_range_min: oppRel?.min_amount ?? null,
            amount_range_max: oppRel?.max_amount ?? null,
            currency: updated.currency,
            disclose_exact_amount: updated.disclose_exact_amount,
            owner_approved_public: updated.public_opt_in,
            funded_at: now.slice(0, 10),
            funding_purpose: updated.funding_purpose,
            funding_status: "milestone_based",
            is_verified_provider: Boolean(oppRel?.funding_providers?.is_verified),
          },
          { onConflict: "application_id" },
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (payload.action === "save_review") {
      const { error } = await sb.from("funding_reviews").upsert(
        {
          application_id: payload.applicationId,
          reviewer_user_id: user.id,
          technical_score: payload.technicalScore,
          team_score: payload.teamScore,
          ecosystem_fit_score: payload.ecosystemFitScore,
          notes: payload.notes,
          recommendation: payload.recommendation,
        },
        { onConflict: "application_id,reviewer_user_id" },
      );
      if (error) return NextResponse.json({ error: error.message }, { status: 403 });
      return NextResponse.json({ ok: true });
    }

    if (payload.action === "update_milestone") {
      const { error } = await sb
        .from("funding_milestones")
        .update({
          status: payload.status,
          completed_at: payload.status === "completed" ? now : null,
        })
        .eq("id", payload.milestoneId)
        .eq("application_id", payload.applicationId);
      if (error) return NextResponse.json({ error: error.message }, { status: 403 });
      return NextResponse.json({ ok: true });
    }
  }

  // Local persistent store
  const db = readLocalDb();
  const app = db.fundingApplications.find((a) => a.id === payload.applicationId);
  if (!app) return NextResponse.json({ error: "Application not found" }, { status: 404 });

  const opp = db.fundingOpportunities.find((o) => o.id === app.opportunityId);
  const prov = opp ? db.fundingProviders.find((p) => p.id === opp.providerId) : null;
  const isProvider = (!!prov && prov.ownerUserId === user.id) || user.role === "admin";
  const isApplicant = app.applicantUserId === user.id;

  if (payload.action === "applicant_transparency") {
    if (!isApplicant) return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
    app.publicOptIn = payload.publicOptIn;
    app.discloseExactAmount = payload.discloseExactAmount;
    app.updatedAt = now;
    const rec = db.fundingRecords.find((r) => r.applicationId === app.id);
    if (rec) {
      rec.ownerApprovedPublic = payload.publicOptIn;
      rec.discloseExactAmount = payload.discloseExactAmount;
    }
    writeLocalDb(db);
    return NextResponse.json({ ok: true });
  }

  if (payload.action === "update_milestone") {
    if (!isApplicant && !isProvider) {
      return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
    }
    const ms = app.milestones.find((m) => m.id === payload.milestoneId);
    if (!ms) return NextResponse.json({ error: "Milestone not found" }, { status: 404 });
    ms.status = payload.status;
    if (payload.status === "completed") ms.completedAt = now;
    const rec = db.fundingRecords.find((r) => r.applicationId === app.id);
    if (rec) {
      const recMs = rec.milestones.find((m) => m.id === payload.milestoneId);
      if (recMs) {
        recMs.status = payload.status;
        recMs.completedAt = ms.completedAt;
      }
    }
    writeLocalDb(db);
    return NextResponse.json({ ok: true });
  }

  // Provider-only actions
  if (!isProvider || app.status === "draft") {
    return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
  }

  if (payload.action === "update_status") {
    app.status = payload.status;
    if (payload.decisionNote !== undefined) app.decisionNote = payload.decisionNote || null;
    app.reviewedAt = now;
    app.updatedAt = now;

    if (payload.status === "funded") {
      const linkedProj =
        db.projects.find((p) => p.id === app.projectId || p.slug === app.projectSlug) ??
        db.projects.find((p) => p.name.toLowerCase() === app.projectName.toLowerCase());

      if (linkedProj) {
        let rec = db.fundingRecords.find((r) => r.applicationId === app.id);
        if (!rec) {
          rec = {
            id: newId(),
            projectId: linkedProj.id ?? linkedProj.slug,
            projectSlug: linkedProj.slug,
            projectName: linkedProj.name,
            projectCategory: linkedProj.category,
            projectEcosystem: linkedProj.ecosystem,
            providerId: prov?.id ?? null,
            applicationId: app.id,
            providerName: prov?.name ?? opp?.providerName ?? "Funding Provider",
            fundingType: opp?.fundingType ?? "grant",
            exactAmount: app.requestedAmount,
            amountRangeMin: opp?.minAmount ?? null,
            amountRangeMax: opp?.maxAmount ?? null,
            currency: app.currency,
            discloseExactAmount: app.discloseExactAmount,
            ownerApprovedPublic: app.publicOptIn, // Private by default unless applicant/owner opted in!
            fundedAt: now.slice(0, 10),
            fundingPurpose: app.fundingPurpose,
            fundingStatus: app.milestones.length > 0 ? "milestone_based" : "committed",
            isVerifiedProvider: Boolean(prov?.isVerified),
            milestones: app.milestones.map((m) => ({ ...m })),
            source: "local",
          };
          db.fundingRecords.unshift(rec);
        } else {
          rec.exactAmount = app.requestedAmount;
          rec.ownerApprovedPublic = app.publicOptIn;
          rec.discloseExactAmount = app.discloseExactAmount;
        }
      }
    }

    writeLocalDb(db);
    return NextResponse.json({ ok: true });
  }

  if (payload.action === "save_review") {
    const existingRev = app.reviews.find((r) => r.reviewerUserId === user.id);
    if (existingRev) {
      existingRev.technicalScore = payload.technicalScore;
      existingRev.teamScore = payload.teamScore;
      existingRev.ecosystemFitScore = payload.ecosystemFitScore;
      existingRev.notes = payload.notes;
      existingRev.recommendation = payload.recommendation;
      existingRev.updatedAt = now;
    } else {
      app.reviews.push({
        id: newId(),
        applicationId: app.id,
        reviewerUserId: user.id,
        reviewerName: user.displayName,
        technicalScore: payload.technicalScore,
        teamScore: payload.teamScore,
        ecosystemFitScore: payload.ecosystemFitScore,
        notes: payload.notes,
        recommendation: payload.recommendation,
        createdAt: now,
        updatedAt: now,
      });
    }
    if (app.status === "submitted") app.status = "under_review";
    app.updatedAt = now;
    writeLocalDb(db);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });
    const { error } = await sb
      .from("funding_applications")
      .delete()
      .eq("id", id)
      .eq("applicant_user_id", user.id)
      .eq("status", "draft");
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  const db = readLocalDb();
  const idx = db.fundingApplications.findIndex(
    (a) => a.id === id && a.applicantUserId === user.id && a.status === "draft",
  );
  if (idx === -1) return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
  db.fundingApplications.splice(idx, 1);
  writeLocalDb(db);
  return NextResponse.json({ ok: true });
}
