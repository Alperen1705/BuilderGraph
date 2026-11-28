"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ExternalLink, FileText, Info, Link2, Lock, Plus, Trash2, Upload } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { ECOSYSTEMS } from "@/lib/ecosystems";
import {
  getLocalFundingDraft,
  upsertLocalFundingDraft,
} from "@/lib/funding/local-drafts";
import { PROJECT_CATEGORIES } from "@/lib/matching";
import type {
  ApplicationDocument,
  DevelopmentStage,
  DocumentType,
  FundingApplication,
  FundingCurrency,
  FundingOpportunity,
  Project,
  TeamMember,
} from "@/lib/types";

interface MilestoneDraft {
  id?: string;
  title: string;
  description: string;
  targetDate: string;
  amount: string;
}

export function FundingApplicationForm({
  opportunity,
  userProjects,
  existingApplication,
  signedIn = true,
  localDraftId = null,
  initialProjectSlug = null,
  defaultTeamMember,
}: {
  opportunity: FundingOpportunity;
  userProjects: Project[];
  existingApplication?: FundingApplication | null;
  signedIn?: boolean;
  localDraftId?: string | null;
  initialProjectSlug?: string | null;
  defaultTeamMember: TeamMember;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { pushToast } = useToast();

  const [appId, setAppId] = useState<string | undefined>(existingApplication?.id);
  const [currentLocalDraftId, setCurrentLocalDraftId] = useState<string | undefined>(
    localDraftId ?? undefined,
  );
  const [authSubmitModalOpen, setAuthSubmitModalOpen] = useState(false);
  const [selectedProjectSlug, setSelectedProjectSlug] = useState(
    existingApplication?.projectSlug ?? "",
  );
  const [projectName, setProjectName] = useState(existingApplication?.projectName ?? "");
  const [projectDescription, setProjectDescription] = useState(
    existingApplication?.projectDescription ?? "",
  );
  const [ecosystem, setEcosystem] = useState(
    existingApplication?.ecosystem ?? opportunity.ecosystems[0] ?? "solana",
  );
  const [category, setCategory] = useState(
    existingApplication?.category ?? opportunity.categories[0] ?? "DeFi",
  );
  const [githubRepoUrl, setGithubRepoUrl] = useState(existingApplication?.githubRepoUrl ?? "");
  const [websiteUrl, setWebsiteUrl] = useState(existingApplication?.websiteUrl ?? "");
  const [stage, setStage] = useState<DevelopmentStage>(
    existingApplication?.developmentStage ??
      (opportunity.requiredStage === "any" ? "mvp" : opportunity.requiredStage),
  );
  const [requestedAmount, setRequestedAmount] = useState(
    String(existingApplication?.requestedAmount ?? opportunity.minAmount ?? 15000),
  );
  const [currency, setCurrency] = useState<FundingCurrency>(
    existingApplication?.currency ?? opportunity.currency,
  );
  const [fundingPurpose, setFundingPurpose] = useState(existingApplication?.fundingPurpose ?? "");
  const [roadmap, setRoadmap] = useState(existingApplication?.roadmap ?? "");

  const [team, setTeam] = useState<TeamMember[]>(
    existingApplication?.teamMembers.length
      ? existingApplication.teamMembers
      : [defaultTeamMember],
  );
  const [milestones, setMilestones] = useState<MilestoneDraft[]>(
    existingApplication?.milestones.length
      ? existingApplication.milestones.map((m) => ({
          id: m.id,
          title: m.title,
          description: m.description,
          targetDate: m.targetDate ?? "",
          amount: m.amount !== null ? String(m.amount) : "",
        }))
      : [{ title: "", description: "", targetDate: "", amount: "" }],
  );

  const [documents, setDocuments] = useState<ApplicationDocument[]>(
    existingApplication?.documents ?? [],
  );
  const [docType, setDocType] = useState<DocumentType>("pitch_deck");
  const [extDocName, setExtDocName] = useState("");
  const [extDocUrl, setExtDocUrl] = useState("");
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const [publicOptIn, setPublicOptIn] = useState(Boolean(existingApplication?.publicOptIn));
  const [discloseExact, setDiscloseExact] = useState(
    Boolean(existingApplication?.discloseExactAmount),
  );

  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  function onSelectProject(slug: string) {
    setSelectedProjectSlug(slug);
    const p = userProjects.find((x) => x.slug === slug);
    if (!p) return;
    setProjectName(p.name);
    setProjectDescription(p.about || p.description);
    setEcosystem(p.ecosystem);
    setCategory(p.category);
    setGithubRepoUrl(p.repoUrl);
    setWebsiteUrl(p.website);
    if (p.stage) setStage(p.stage);
  }

  // Hydrate local browser draft or ?project= query parameter when not editing a server application
  useEffect(() => {
    if (existingApplication) return;
    if (localDraftId) {
      const saved = getLocalFundingDraft(localDraftId);
      if (saved) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCurrentLocalDraftId(saved.id);
        setSelectedProjectSlug(saved.projectSlug ?? "");
        setProjectName(saved.projectName);
        setProjectDescription(saved.projectDescription);
        setEcosystem(saved.ecosystem);
        setCategory(saved.category);
        setGithubRepoUrl(saved.githubRepoUrl);
        setWebsiteUrl(saved.websiteUrl);
        setStage(saved.developmentStage);
        setRequestedAmount(String(saved.requestedAmount));
        setCurrency(saved.currency);
        setFundingPurpose(saved.fundingPurpose);
        setRoadmap(saved.roadmap);
        if (saved.teamMembers.length > 0) setTeam(saved.teamMembers);
        if (saved.milestones.length > 0) {
          setMilestones(
            saved.milestones.map((m) => ({
              id: m.id,
              title: m.title,
              description: m.description,
              targetDate: m.targetDate ?? "",
              amount: m.amount !== null ? String(m.amount) : "",
            })),
          );
        }
        if (saved.documents.length > 0) setDocuments(saved.documents);
        setPublicOptIn(saved.publicOptIn);
        setDiscloseExact(saved.discloseExactAmount);
      }
      return;
    }
    if (initialProjectSlug) {
      const p = userProjects.find((x) => x.slug === initialProjectSlug);
      if (p) {
        setSelectedProjectSlug(p.slug);
        setProjectName(p.name);
        setProjectDescription(p.about || p.description);
        setEcosystem(p.ecosystem);
        setCategory(p.category);
        setGithubRepoUrl(p.repoUrl);
        setWebsiteUrl(p.website);
        if (p.stage) setStage(p.stage);
      }
    }
  }, [existingApplication, localDraftId, initialProjectSlug, userProjects]);

  function saveBrowserDraft(): string {
    const cleanTeam = team.filter((m) => m.name.trim() && m.role.trim());
    const cleanMilestones = milestones
      .filter((m) => m.title.trim().length >= 2)
      .map((m) => ({
        id: m.id,
        title: m.title.trim(),
        description: m.description.trim(),
        targetDate: m.targetDate || null,
        amount: m.amount ? Number(m.amount) : null,
      }));
    const saved = upsertLocalFundingDraft({
      id: currentLocalDraftId,
      opportunityId: opportunity.id,
      opportunitySlug: opportunity.slug,
      opportunityTitle: opportunity.title,
      providerName: opportunity.providerName,
      projectSlug: selectedProjectSlug || null,
      projectName: projectName.trim() || opportunity.title,
      projectDescription: projectDescription.trim(),
      ecosystem,
      category,
      githubRepoUrl: githubRepoUrl.trim(),
      websiteUrl: websiteUrl.trim(),
      developmentStage: stage,
      requestedAmount: Number(requestedAmount) || 0,
      currency,
      fundingPurpose: fundingPurpose.trim(),
      roadmap: roadmap.trim(),
      teamMembers: cleanTeam,
      milestones: cleanMilestones,
      documents,
      publicOptIn,
      discloseExactAmount: discloseExact,
    });
    setCurrentLocalDraftId(saved.id);
    return saved.id;
  }

  async function persistApplication(submitFinal: boolean): Promise<string | null> {
    const matchedProj = userProjects.find((p) => p.slug === selectedProjectSlug);
    const cleanTeam = team.filter((m) => m.name.trim() && m.role.trim());
    const cleanMilestones = milestones
      .filter((m) => m.title.trim().length >= 2)
      .map((m) => ({
        id: m.id,
        title: m.title.trim(),
        description: m.description.trim(),
        targetDate: m.targetDate || null,
        amount: m.amount ? Number(m.amount) : null,
      }));

    setBusy(true);
    const res = await fetch("/api/funding/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: appId,
        opportunityId: opportunity.id,
        projectId: matchedProj?.id ?? null,
        projectSlug: matchedProj?.slug ?? (selectedProjectSlug || null),
        projectName,
        projectDescription,
        ecosystem,
        category,
        githubRepoUrl,
        websiteUrl,
        teamMembers: cleanTeam,
        developmentStage: stage,
        requestedAmount: Number(requestedAmount) || 0,
        currency,
        fundingPurpose,
        roadmap,
        milestones: cleanMilestones,
        publicOptIn,
        discloseExactAmount: discloseExact,
        submit: submitFinal,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
    setBusy(false);

    if (!res.ok || !data.id) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return null;
    }
    setAppId(data.id);
    return data.id;
  }

  async function onSaveDraft() {
    if (!signedIn) {
      saveBrowserDraft();
      pushToast(t("funding.application.localDraftSavedMsg"), "success");
      router.push("/funding/applications");
      return;
    }
    const savedId = await persistApplication(false);
    if (savedId) {
      pushToast(t("funding.application.savedDraftMsg"), "success");
      router.refresh();
    }
  }

  async function onConfirmSubmit() {
    setConfirmSubmitOpen(false);
    if (!signedIn) {
      setAuthSubmitModalOpen(true);
      return;
    }
    const savedId = await persistApplication(true);
    if (savedId) {
      pushToast(t("funding.application.submittedMsg"), "success");
      router.push("/funding/applications");
      router.refresh();
    }
  }

  async function ensureApplicationId(): Promise<string | null> {
    if (appId) return appId;
    return persistApplication(false);
  }

  async function onUploadFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!signedIn) {
      pushToast(t("funding.application.privateUploadRequiresAuth"), "info");
      return;
    }
    const ensuredId = await ensureApplicationId();
    if (!ensuredId) return;

    setUploadingDoc(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("docType", docType);
    const res = await fetch(`/api/funding/applications/${ensuredId}/documents`, {
      method: "POST",
      body: fd,
    });
    const data = (await res.json().catch(() => ({}))) as {
      document?: ApplicationDocument;
      error?: string;
    };
    setUploadingDoc(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    if (data.document) setDocuments((cur) => [...cur, data.document!]);
    pushToast(t("common.savedSuccess"), "success");
    router.refresh();
  }

  async function onAddExternalDoc() {
    if (!extDocName.trim() || !extDocUrl.trim()) return;
    if (!signedIn) {
      const localDoc: ApplicationDocument = {
        id: `local-doc-${Date.now()}`,
        applicationId: currentLocalDraftId ?? "local",
        uploadedBy: "local",
        fileName: extDocName.trim(),
        externalUrl: extDocUrl.trim(),
        docType,
        createdAt: new Date().toISOString(),
      };
      setDocuments((cur) => [...cur, localDoc]);
      setExtDocName("");
      setExtDocUrl("");
      pushToast(t("common.savedSuccess"), "success");
      return;
    }
    const ensuredId = await ensureApplicationId();
    if (!ensuredId) return;

    setUploadingDoc(true);
    const res = await fetch(`/api/funding/applications/${ensuredId}/documents`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: extDocName.trim(),
        externalUrl: extDocUrl.trim(),
        docType,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      document?: ApplicationDocument;
      error?: string;
    };
    setUploadingDoc(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    if (data.document) setDocuments((cur) => [...cur, data.document!]);
    setExtDocName("");
    setExtDocUrl("");
    pushToast(t("common.savedSuccess"), "success");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {!signedIn && (
        <div className="flex flex-col gap-2 rounded-md border border-brand/35 bg-brand/8 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 size-4 shrink-0 text-brand" />
            <div>
              <p className="font-semibold text-foreground">
                {t("funding.application.localDraftBannerTitle")}
              </p>
              <p className="mt-0.5 text-muted-foreground">
                {t("funding.application.localDraftBannerDesc")}
              </p>
            </div>
          </div>
          {opportunity.officialUrl && (
            <Button asChild variant="secondary" size="sm" className="shrink-0">
              <a href={opportunity.officialUrl} target="_blank" rel="noopener noreferrer">
                {t("funding.officialLink")} <ExternalLink className="size-3.5" />
              </a>
            </Button>
          )}
        </div>
      )}

      {/* Guided 4-Step Application Progress Strip */}
      <div className="surface-card grid grid-cols-2 gap-2 rounded-md border border-border p-3 sm:grid-cols-4">
        {[
          { href: "#step-scope", label: t("funding.step1"), done: Boolean(projectName.trim() && projectDescription.trim()) },
          { href: "#step-team", label: t("funding.step2"), done: team.some((m) => m.name.trim()) },
          { href: "#step-docs", label: t("funding.step3"), done: documents.length > 0 },
          { href: "#step-submit", label: t("funding.step4"), done: publicOptIn },
        ].map((st) => (
          <a
            key={st.href}
            href={st.href}
            className="flex items-center gap-2 rounded-lg border border-border/60 bg-background/50 px-3 py-2 text-xs transition-colors hover:border-brand/40"
          >
            <span
              className={`size-2 shrink-0 rounded-full ${st.done ? "bg-success" : "bg-brand"}`}
            />
            <span className="truncate font-medium text-foreground">{st.label}</span>
          </a>
        ))}
      </div>

      {/* 1. Core Project & Funding Request */}
      <Card id="step-scope">
        <CardHeader>
          <CardTitle>{opportunity.title}</CardTitle>
          <CardDescription>{opportunity.providerName}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {userProjects.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="app-prefill">{t("funding.application.prefillProject")}</Label>
              <Select
                id="app-prefill"
                value={selectedProjectSlug}
                onChange={(e) => onSelectProject(e.target.value)}
              >
                <option value="">{t("funding.application.selectProjectPlaceholder")}</option>
                {userProjects.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name} ({p.ecosystem})
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="app-pname">{t("funding.application.projectName")}</Label>
              <Input
                id="app-pname"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="app-stage">{t("funding.application.stage")}</Label>
              <Select
                id="app-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value as DevelopmentStage)}
              >
                <option value="idea">{t("projects.stage.idea")}</option>
                <option value="mvp">{t("projects.stage.mvp")}</option>
                <option value="testnet">{t("projects.stage.testnet")}</option>
                <option value="mainnet">{t("projects.stage.mainnet")}</option>
                <option value="growth">{t("projects.stage.growth")}</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-pdesc">{t("funding.application.projectDesc")}</Label>
            <Textarea
              id="app-pdesc"
              rows={4}
              value={projectDescription}
              onChange={(e) => setProjectDescription(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="app-eco">{t("funding.application.ecosystem")}</Label>
              <Select id="app-eco" value={ecosystem} onChange={(e) => setEcosystem(e.target.value)}>
                {ECOSYSTEMS.map((e) => (
                  <option key={e.slug} value={e.slug}>
                    {e.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="app-cat">{t("funding.application.category")}</Label>
              <Select id="app-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="app-repo">{t("funding.application.repoUrl")}</Label>
              <Input
                id="app-repo"
                type="url"
                value={githubRepoUrl}
                onChange={(e) => setGithubRepoUrl(e.target.value)}
                placeholder="https://github.com/org/repo"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="app-web">{t("funding.application.websiteUrl")}</Label>
              <Input
                id="app-web"
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://…"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="app-amt">{t("funding.application.requestedAmount")}</Label>
              <Input
                id="app-amt"
                type="number"
                min={0}
                value={requestedAmount}
                onChange={(e) => setRequestedAmount(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="app-cur">{t("funding.application.currency")}</Label>
              <Select
                id="app-cur"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as FundingCurrency)}
              >
                <option value="USDC">USDC</option>
                <option value="USD">USD</option>
                <option value="SOL">SOL</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-purpose">{t("funding.application.purpose")}</Label>
            <Textarea
              id="app-purpose"
              rows={3}
              value={fundingPurpose}
              onChange={(e) => setFundingPurpose(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-roadmap">{t("funding.application.roadmap")}</Label>
            <Textarea
              id="app-roadmap"
              rows={4}
              value={roadmap}
              onChange={(e) => setRoadmap(e.target.value)}
              required
            />
          </div>
        </CardContent>
      </Card>

      {/* 2. Team Members */}
      <Card id="step-team">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>{t("funding.application.teamTitle")}</CardTitle>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setTeam((cur) => [...cur, { name: "", role: "", github: "" }])}
          >
            <Plus /> {t("funding.application.addMember")}
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {team.map((m, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <Input
                value={m.name}
                onChange={(e) =>
                  setTeam((cur) =>
                    cur.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                  )
                }
                placeholder={t("funding.application.memberName")}
              />
              <Input
                value={m.role}
                onChange={(e) =>
                  setTeam((cur) =>
                    cur.map((x, i) => (i === idx ? { ...x, role: e.target.value } : x)),
                  )
                }
                placeholder={t("funding.application.memberRole")}
              />
              <Input
                value={m.github ?? ""}
                onChange={(e) =>
                  setTeam((cur) =>
                    cur.map((x, i) => (i === idx ? { ...x, github: e.target.value } : x)),
                  )
                }
                placeholder={t("funding.application.memberGithub")}
              />
              {team.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setTeam((cur) => cur.filter((_, i) => i !== idx))}
                  aria-label={t("common.remove")}
                >
                  <Trash2 className="size-4 text-muted-foreground" />
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* 3. Milestones */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>{t("funding.application.milestonesTitle")}</CardTitle>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              setMilestones((cur) => [
                ...cur,
                { title: "", description: "", targetDate: "", amount: "" },
              ])
            }
          >
            <Plus /> {t("funding.application.addMilestone")}
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {milestones.map((ms, idx) => (
            <div key={idx} className="space-y-2 rounded-lg border border-border p-3">
              <div className="grid gap-2 sm:grid-cols-[1fr_140px_160px_auto]">
                <Input
                  value={ms.title}
                  onChange={(e) =>
                    setMilestones((cur) =>
                      cur.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)),
                    )
                  }
                  placeholder={t("funding.application.milestoneTitle")}
                />
                <Input
                  type="number"
                  min={0}
                  value={ms.amount}
                  onChange={(e) =>
                    setMilestones((cur) =>
                      cur.map((x, i) => (i === idx ? { ...x, amount: e.target.value } : x)),
                    )
                  }
                  placeholder={t("funding.application.milestoneAmount")}
                />
                <Input
                  type="date"
                  value={ms.targetDate}
                  onChange={(e) =>
                    setMilestones((cur) =>
                      cur.map((x, i) => (i === idx ? { ...x, targetDate: e.target.value } : x)),
                    )
                  }
                />
                {milestones.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setMilestones((cur) => cur.filter((_, i) => i !== idx))}
                    aria-label={t("common.remove")}
                  >
                    <Trash2 className="size-4 text-muted-foreground" />
                  </Button>
                )}
              </div>
              <Input
                value={ms.description}
                onChange={(e) =>
                  setMilestones((cur) =>
                    cur.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)),
                  )
                }
                placeholder={t("funding.application.milestoneDesc")}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* 4. Private Supporting Documents */}
      <Card id="step-docs">
        <CardHeader>
          <CardTitle>{t("funding.application.docsTitle")}</CardTitle>
          <CardDescription>{t("funding.application.docsHint")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5 sm:w-52">
              <Label htmlFor="doc-type">{t("funding.docTypes.other")}</Label>
              <Select
                id="doc-type"
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocumentType)}
              >
                <option value="pitch_deck">{t("funding.docTypes.pitch_deck")}</option>
                <option value="whitepaper">{t("funding.docTypes.whitepaper")}</option>
                <option value="budget">{t("funding.docTypes.budget")}</option>
                <option value="technical_spec">{t("funding.docTypes.technical_spec")}</option>
                <option value="other">{t("funding.docTypes.other")}</option>
              </Select>
            </div>

            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-accent">
              <Upload className="size-3.5" />
              {uploadingDoc ? t("common.uploading") : t("funding.application.uploadFile")}
              <input
                type="file"
                accept=".pdf,.pptx,.docx,.png,.jpg,.jpeg,.webp"
                onChange={onUploadFile}
                className="sr-only"
                disabled={uploadingDoc}
              />
            </label>
          </div>

          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Input
              value={extDocName}
              onChange={(e) => setExtDocName(e.target.value)}
              placeholder={t("funding.application.docTitlePlaceholder")}
            />
            <Input
              type="url"
              value={extDocUrl}
              onChange={(e) => setExtDocUrl(e.target.value)}
              placeholder={t("funding.application.docExternalUrl")}
            />
            <Button
              type="button"
              variant="secondary"
              disabled={uploadingDoc}
              onClick={onAddExternalDoc}
            >
              <Link2 /> {t("common.add")}
            </Button>
          </div>

          {documents.length > 0 && (
            <ul className="divide-y divide-border rounded-lg border border-border px-3">
              {documents.map((doc) => (
                <li key={doc.id} className="flex items-center justify-between py-2.5 text-xs">
                  <span className="inline-flex items-center gap-2 font-medium">
                    <FileText className="size-3.5 text-brand" />
                    <a
                      href={doc.storagePath ?? doc.externalUrl ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline"
                    >
                      {doc.fileName}
                    </a>
                  </span>
                  <Badge variant="outline">{t(`funding.docTypes.${doc.docType}`)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* 5. Funding Transparency Consent */}
      <Card id="step-submit">
        <CardHeader>
          <CardTitle>{t("funding.application.transparencyConsentTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs text-muted-foreground">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={publicOptIn}
              onChange={(e) => setPublicOptIn(e.target.checked)}
              className="mt-0.5 size-4 accent-brand"
            />
            <span>{t("funding.application.publicOptInLabel")}</span>
          </label>
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={discloseExact}
              disabled={!publicOptIn}
              onChange={(e) => setDiscloseExact(e.target.checked)}
              className="mt-0.5 size-4 accent-brand"
            />
            <span>{t("funding.application.discloseExactLabel")}</span>
          </label>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="secondary" disabled={busy} onClick={onSaveDraft}>
          {busy
            ? t("common.saving")
            : signedIn
              ? t("funding.application.saveDraftBtn")
              : t("funding.application.saveLocalDraftBtn")}
        </Button>
        {signedIn ? (
          <Button
            type="button"
            disabled={busy || !projectName.trim() || !projectDescription.trim()}
            onClick={() => setConfirmSubmitOpen(true)}
          >
            {t("funding.application.submitAppBtn")}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              saveBrowserDraft();
              setAuthSubmitModalOpen(true);
            }}
          >
            <Lock className="size-3.5 text-warning" />{" "}
            {t("funding.application.authRequiredSubmitBtn")}
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={confirmSubmitOpen}
        onClose={() => setConfirmSubmitOpen(false)}
        onConfirm={onConfirmSubmit}
        title={t("funding.application.submitConfirmTitle", { provider: opportunity.providerName })}
        description={t("funding.application.submitConfirmBody", {
          provider: opportunity.providerName,
        })}
        confirmLabel={t("funding.application.submitAppBtn")}
        busy={busy}
      />

      <Modal
        open={authSubmitModalOpen}
        onClose={() => setAuthSubmitModalOpen(false)}
        title={t("funding.application.authSubmitModalTitle")}
        description={t("funding.application.authSubmitModalDesc", {
          provider: opportunity.providerName,
        })}
      >
        <div className="space-y-4 text-xs text-muted-foreground">
          <p className="rounded-sm border border-border bg-surface p-3 text-foreground">
            {t("funding.application.localDraftSavedHint")}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setAuthSubmitModalOpen(false);
                router.push("/funding/applications");
              }}
            >
              {t("funding.application.viewLocalDraftsBtn")}
            </Button>
            {opportunity.officialUrl && (
              <Button asChild variant="secondary">
                <a href={opportunity.officialUrl} target="_blank" rel="noopener noreferrer">
                  {t("funding.officialLink")} <ExternalLink className="size-3.5" />
                </a>
              </Button>
            )}
            <Button asChild>
              <Link
                href={`/login?next=${encodeURIComponent(`/funding/${opportunity.slug}/apply`)}`}
              >
                {t("nav.signIn")}
              </Link>
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
