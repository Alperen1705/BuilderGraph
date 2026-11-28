import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { FundingApplicationForm } from "@/components/funding/application-form";
import { PageHeader } from "@/components/shared/page-header";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getFundingApplicationForViewer,
  getFundingOpportunity,
  getProjects,
  getUserOwnedProjects,
} from "@/lib/data";
import { getServerI18n } from "@/lib/i18n/server";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ edit?: string; project?: string; localDraft?: string }>;
};

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("funding.application.pageTitle") };
}

export default async function ApplyToOpportunityPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const user = await getCurrentUser();

  const [{ t }, opp] = await Promise.all([getServerI18n(), getFundingOpportunity(slug)]);
  if (!opp) notFound();

  const userProjects = user
    ? await getUserOwnedProjects(user.id)
    : (await getProjects()).projects;

  const existing =
    user && sp.edit ? await getFundingApplicationForViewer(sp.edit, user) : null;

  return (
    <>
      <Link
        href={`/funding/${opp.slug}`}
        className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> {opp.title}
      </Link>
      <PageHeader title={t("funding.application.pageTitle")} description={opp.summary} />
      <FundingApplicationForm
        opportunity={opp}
        userProjects={userProjects}
        existingApplication={existing}
        signedIn={!!user}
        localDraftId={sp.localDraft ?? null}
        initialProjectSlug={sp.project ?? null}
        defaultTeamMember={{
          name: user?.displayName ?? "",
          role: "Lead Builder",
          github: user?.githubUsername ?? undefined,
        }}
      />
    </>
  );
}
