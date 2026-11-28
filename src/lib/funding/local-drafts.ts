"use client";

import type {
  ApplicationDocument,
  DevelopmentStage,
  FundingCurrency,
  TeamMember,
} from "@/lib/types";

export const LOCAL_FUNDING_DRAFTS_KEY = "buildergraph_local_funding_drafts";

export interface LocalMilestoneDraft {
  id?: string;
  title: string;
  description: string;
  targetDate: string | null;
  amount: number | null;
}

export interface LocalFundingDraft {
  id: string;
  opportunityId: string;
  opportunitySlug: string;
  opportunityTitle: string;
  providerName: string;
  projectSlug: string | null;
  projectName: string;
  projectDescription: string;
  ecosystem: string;
  category: string;
  githubRepoUrl: string;
  websiteUrl: string;
  developmentStage: DevelopmentStage;
  requestedAmount: number;
  currency: FundingCurrency;
  fundingPurpose: string;
  roadmap: string;
  teamMembers: TeamMember[];
  milestones: LocalMilestoneDraft[];
  documents: ApplicationDocument[];
  publicOptIn: boolean;
  discloseExactAmount: boolean;
  updatedAt: string;
}

export function readLocalFundingDrafts(): LocalFundingDraft[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_FUNDING_DRAFTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as LocalFundingDraft[]).sort((a, b) =>
      (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""),
    );
  } catch {
    return [];
  }
}

export function getLocalFundingDraft(id: string): LocalFundingDraft | null {
  return readLocalFundingDrafts().find((d) => d.id === id) ?? null;
}

export function upsertLocalFundingDraft(
  draft: Omit<LocalFundingDraft, "id" | "updatedAt"> & { id?: string },
): LocalFundingDraft {
  const existing = readLocalFundingDrafts();
  const id =
    draft.id ??
    `local-draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const record: LocalFundingDraft = {
    ...draft,
    id,
    updatedAt: new Date().toISOString(),
  };
  const next = [record, ...existing.filter((x) => x.id !== id)];
  try {
    window.localStorage.setItem(LOCAL_FUNDING_DRAFTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return record;
}

export function deleteLocalFundingDraft(id: string): LocalFundingDraft[] {
  const next = readLocalFundingDrafts().filter((x) => x.id !== id);
  try {
    window.localStorage.setItem(LOCAL_FUNDING_DRAFTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}
