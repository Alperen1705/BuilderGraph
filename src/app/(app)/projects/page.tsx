import { ProjectExplorer } from "@/components/projects/project-explorer";
import { AddProjectButton } from "@/components/projects/project-form-modal";
import { RepoLookup } from "@/components/projects/repo-lookup";
import { PageHeader } from "@/components/shared/page-header";
import { DataNotice } from "@/components/shared/states";
import { getCurrentUser } from "@/lib/auth/session";
import { getProjects } from "@/lib/data";
import { getServerI18n } from "@/lib/i18n/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata() {
  const { t } = await getServerI18n();
  return { title: t("projects.title") };
}

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; ecosystem?: string; category?: string; tech?: string }>;
}) {
  const [sp, { t }, user, { projects, demoEnabled }] = await Promise.all([
    searchParams,
    getServerI18n(),
    getCurrentUser(),
    getProjects(),
  ]);

  return (
    <>
      <PageHeader
        title={t("projects.title")}
        description={t("projects.description")}
        actions={
          <div className="flex flex-wrap items-end gap-3">
            <RepoLookup />
            <AddProjectButton signedIn={!!user} />
          </div>
        }
      />
      <DataNotice supabaseConfigured={isSupabaseConfigured()} demoEnabled={demoEnabled} />
      <ProjectExplorer
        projects={projects}
        initialQuery={sp.q ?? ""}
        initialEcosystem={sp.ecosystem ?? ""}
        initialCategory={sp.category ?? ""}
        initialTechnology={sp.tech ?? ""}
      />
    </>
  );
}
