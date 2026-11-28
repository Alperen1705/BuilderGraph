"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useI18n } from "@/components/providers/i18n-provider";

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--input)",
  borderRadius: 4,
  fontSize: 12,
  fontFamily: "var(--font-mono)",
  color: "var(--foreground)",
};

export function ActivityChart({ data }: { data: { month: string; commits: number }[] }) {
  const { t } = useI18n();
  if (data.length === 0) {
    return (
      <p className="py-16 text-center font-mono text-xs text-muted-foreground">
        {t("dashboard.noActivityData")}
      </p>
    );
  }
  return (
    <div className="h-60 w-full" role="img" aria-label={t("dashboard.activityDesc")}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="commitsFillBrand" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.24} />
              <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="2 3" vertical={false} />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          />
          <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: "var(--brand)", strokeOpacity: 0.4 }} />
          <Area
            type="monotone"
            dataKey="commits"
            name={t("dashboard.commitsLabel")}
            stroke="var(--brand)"
            strokeWidth={1.75}
            fill="url(#commitsFillBrand)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DeveloperCadenceChart({
  data,
}: {
  data: { bucket: string; developers: number; repos: number }[];
}) {
  const { t } = useI18n();
  const total = data.reduce((s, d) => s + d.developers, 0);
  if (total === 0) {
    return (
      <p className="py-16 text-center font-mono text-xs text-muted-foreground">
        {t("dashboard.noRecentDevs")}
      </p>
    );
  }
  return (
    <div className="h-60 w-full" role="img" aria-label={t("dashboard.devCadenceDesc")}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="2 3" vertical={false} />
          <XAxis
            dataKey="bucket"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--accent)" }} />
          <Bar
            dataKey="developers"
            name={t("nav.developers")}
            fill="var(--brand)"
            radius={[2, 2, 0, 0]}
            maxBarSize={38}
          />
          <Bar
            dataKey="repos"
            name={t("developers.repositoriesTitle")}
            fill="var(--violet)"
            radius={[2, 2, 0, 0]}
            maxBarSize={30}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ProjectOutputChart({
  data,
}: {
  data: { name: string; commits: number; contributors: number }[];
}) {
  const { t } = useI18n();
  if (data.length === 0) {
    return (
      <p className="py-16 text-center font-mono text-xs text-muted-foreground">
        {t("dashboard.noTrendingProjects")}
      </p>
    );
  }
  return (
    <div className="h-60 w-full" role="img" aria-label={t("dashboard.projectOutputDesc")}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="2 3" vertical={false} />
          <XAxis
            dataKey="name"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--accent)" }} />
          <Bar
            dataKey="commits"
            name={t("dashboard.commitsLabel")}
            fill="var(--brand)"
            radius={[2, 2, 0, 0]}
            maxBarSize={34}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ContributionBarChart({
  data,
}: {
  data: { name: string; commits: number; pullRequests: number }[];
}) {
  const { t } = useI18n();
  if (data.length === 0) {
    return (
      <p className="py-10 text-center font-mono text-xs text-muted-foreground">
        {t("developers.noContributions")}
      </p>
    );
  }
  return (
    <div className="h-56 w-full" role="img" aria-label={t("developers.contribChartDesc")}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="2 3" vertical={false} />
          <XAxis
            dataKey="name"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" }}
          />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--accent)" }} />
          <Bar
            dataKey="commits"
            name={t("developers.colCommits")}
            fill="var(--brand)"
            radius={[2, 2, 0, 0]}
            maxBarSize={34}
          />
          <Bar
            dataKey="pullRequests"
            name={t("developers.colPrs")}
            fill="var(--violet)"
            radius={[2, 2, 0, 0]}
            maxBarSize={26}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function EcosystemChart({
  data,
}: {
  data: { name: string; color: string; projects: number; developers: number }[];
}) {
  const { t } = useI18n();
  const total = data.reduce((s, d) => s + d.projects + d.developers, 0);
  if (total === 0) {
    return (
      <p className="py-16 text-center font-mono text-xs text-muted-foreground">
        {t("dashboard.noEcosystemData")}
      </p>
    );
  }
  const chartMetric = data.some((d) => d.projects > 0) ? "projects" : "developers";
  const metricSum = Math.max(
    1,
    data.reduce((s, d) => s + d[chartMetric], 0),
  );

  return (
    <div className="space-y-4">
      <div className="flex h-2 w-full overflow-hidden rounded-xs bg-muted">
        {data.map((d) => (
          <div
            key={d.name}
            style={{
              width: `${Math.max((d[chartMetric] / metricSum) * 100, 4)}%`,
              background: d.color,
            }}
            title={`${d.name}: ${d[chartMetric]}`}
          />
        ))}
      </div>

      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="h-36 w-36 shrink-0" role="img" aria-label={t("dashboard.ecosystemDistDesc")}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey={chartMetric}
                nameKey="name"
                innerRadius={42}
                outerRadius={66}
                paddingAngle={2}
                stroke="none"
              >
                {data.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="w-full space-y-2 text-[13px]">
          {data.map((d) => (
            <li
              key={d.name}
              className="flex items-center gap-2 rounded-sm border border-border bg-background/60 px-2.5 py-1.5"
            >
              <span className="size-2 rounded-xs" style={{ background: d.color }} />
              <span className="font-medium text-foreground">{d.name}</span>
              <span className="ml-auto font-mono text-xs tabular-nums text-muted-foreground">
                {t("dashboard.projectsCount", { n: d.projects })} ·{" "}
                {t("dashboard.devsCount", { n: d.developers })}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
