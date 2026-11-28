"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Coins, FolderGit2, User } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface HeroNode {
  id: string;
  kind: "dev" | "project" | "funding";
  label: string;
  sub: string;
  metric: string;
  href: string;
  x: number;
  y: number;
}

const NODES: HeroNode[] = [
  {
    id: "p-orbit",
    kind: "project",
    label: "Orbit Swap",
    sub: "DeFi · Solana",
    metric: "1,840 ★ · 3 core devs",
    href: "/projects/orbit-swap",
    x: 245,
    y: 118,
  },
  {
    id: "p-sentinel",
    kind: "project",
    label: "Sentinel Audit",
    sub: "Security · Solana",
    metric: "880 ★ · Funded",
    href: "/projects/sentinel-audit",
    x: 375,
    y: 225,
  },
  {
    id: "p-halo",
    kind: "project",
    label: "Halo Wallet",
    sub: "Wallet · Solana",
    metric: "2,310 ★ · 4 contributors",
    href: "/projects/halo-wallet",
    x: 155,
    y: 255,
  },
  {
    id: "d-ada",
    kind: "dev",
    label: "ada-anchor",
    sub: "Rust 62% · Anchor",
    metric: "594 commits · 3 protocols",
    href: "/developers/ada-anchor",
    x: 105,
    y: 92,
  },
  {
    id: "d-kestrel",
    kind: "dev",
    label: "kestrel-labs",
    sub: "Security · Rust 58%",
    metric: "365 commits · Auditor",
    href: "/developers/kestrel-labs",
    x: 420,
    y: 95,
  },
  {
    id: "d-bork",
    kind: "dev",
    label: "borkdev",
    sub: "TypeScript 71% · SDKs",
    metric: "848 commits · Maintainer",
    href: "/developers/borkdev",
    x: 78,
    y: 195,
  },
  {
    id: "d-nova",
    kind: "dev",
    label: "nova-chen",
    sub: "Rust 49% · Risk Engines",
    metric: "427 commits · DeFi",
    href: "/developers/nova-chen",
    x: 265,
    y: 312,
  },
  {
    id: "f-grant",
    kind: "funding",
    label: "Infra Grants",
    sub: "15k–75k USDC",
    metric: "Milestone-based · Verified",
    href: "/funding/solana-developer-tooling-grants",
    x: 448,
    y: 315,
  },
];

const EDGES: [string, string][] = [
  ["d-ada", "p-orbit"],
  ["d-ada", "p-sentinel"],
  ["d-kestrel", "p-orbit"],
  ["d-kestrel", "p-sentinel"],
  ["d-bork", "p-halo"],
  ["d-nova", "p-orbit"],
  ["d-nova", "p-halo"],
  ["p-sentinel", "f-grant"],
  ["p-orbit", "p-halo"],
];

export function HeroNetwork() {
  const { t } = useI18n();
  const [activeId, setActiveId] = useState<string>("p-orbit");

  const nodeMap = new Map(NODES.map((n) => [n.id, n]));
  const activeNode = nodeMap.get(activeId) ?? NODES[0]!;

  const connectedIds = new Set<string>([activeNode.id]);
  for (const [a, b] of EDGES) {
    if (a === activeNode.id) connectedIds.add(b);
    if (b === activeNode.id) connectedIds.add(a);
  }

  return (
    <div className="tech-corners surface-card relative overflow-hidden rounded-md border border-border">
      {/* Terminal Top Bar */}
      <div className="flex items-center justify-between border-b border-border bg-surface px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-xs bg-brand" />
          <span className="tracking-wider text-foreground">{t("landing.heroLiveTopology")}</span>
        </div>
        <span className="hidden sm:inline">NODES: 08 // EDGES: 09</span>
      </div>

      {/* Interactive SVG Canvas */}
      <div className="bg-grid-fine relative px-2 pt-2">
        <svg
          viewBox="0 0 530 370"
          className="h-auto w-full select-none"
          role="img"
          aria-label={t("landing.heroTitle")}
        >
          {/* Edges */}
          {EDGES.map(([s, tId]) => {
            const sn = nodeMap.get(s)!;
            const tn = nodeMap.get(tId)!;
            const hot = s === activeNode.id || tId === activeNode.id;
            const isGrantLink = sn.kind === "funding" || tn.kind === "funding";
            return (
              <g key={`${s}-${tId}`}>
                <line
                  x1={sn.x}
                  y1={sn.y}
                  x2={tn.x}
                  y2={tn.y}
                  stroke={hot ? (isGrantLink ? "var(--success)" : "var(--brand)") : "var(--edge)"}
                  strokeWidth={hot ? 1.75 : 1.1}
                  strokeOpacity={hot ? 0.9 : 0.45}
                />
                {hot && (
                  <line
                    x1={sn.x}
                    y1={sn.y}
                    x2={tn.x}
                    y2={tn.y}
                    stroke={isGrantLink ? "var(--success)" : "var(--brand)"}
                    strokeWidth="2"
                    className="animate-edge-flow"
                  />
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {NODES.map((n) => {
            const isSelected = n.id === activeNode.id;
            const inNeighborhood = connectedIds.has(n.id);
            const stroke =
              n.kind === "dev" ? "var(--brand)" : n.kind === "project" ? "var(--violet)" : "var(--success)";

            return (
              <g
                key={n.id}
                transform={`translate(${n.x}, ${n.y})`}
                onMouseEnter={() => setActiveId(n.id)}
                onClick={() => setActiveId(n.id)}
                className="cursor-pointer transition-opacity duration-200"
                style={{ opacity: inNeighborhood ? 1 : 0.38 }}
              >
                {isSelected && (
                  <circle
                    r="28"
                    fill="none"
                    stroke={stroke}
                    strokeWidth="1"
                    strokeOpacity="0.45"
                    strokeDasharray="3 3"
                  />
                )}

                {n.kind === "project" ? (
                  <rect
                    x="-46"
                    y="-17"
                    width="92"
                    height="34"
                    rx="4"
                    fill="var(--card)"
                    stroke={isSelected ? stroke : "var(--edge)"}
                    strokeWidth={isSelected ? 1.6 : 1.1}
                  />
                ) : n.kind === "funding" ? (
                  <rect
                    x="-48"
                    y="-16"
                    width="96"
                    height="32"
                    rx="4"
                    fill="var(--card)"
                    stroke={isSelected ? "var(--success)" : "var(--edge)"}
                    strokeWidth={isSelected ? 1.6 : 1.1}
                  />
                ) : (
                  <circle
                    r="16"
                    fill="var(--card)"
                    stroke={isSelected ? "var(--brand)" : "var(--edge)"}
                    strokeWidth={isSelected ? 1.7 : 1.2}
                  />
                )}

                {n.kind === "dev" ? (
                  <>
                    <circle r="4.5" fill="var(--brand)" />
                    <text
                      y="29"
                      textAnchor="middle"
                      fill="var(--foreground)"
                      fontSize="10.5"
                      fontFamily="var(--font-mono), monospace"
                    >
                      @{n.label}
                    </text>
                  </>
                ) : (
                  <text
                    y="4"
                    textAnchor="middle"
                    fill="var(--foreground)"
                    fontSize="10.5"
                    fontWeight="600"
                  >
                    {n.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Live Selected Node Inspector Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/95 px-4 py-3 text-xs">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-md border",
              activeNode.kind === "dev" && "border-brand/35 bg-brand/10 text-brand",
              activeNode.kind === "project" && "border-violet/35 bg-violet/10 text-violet",
              activeNode.kind === "funding" && "border-success/35 bg-success/10 text-success",
            )}
          >
            {activeNode.kind === "dev" ? (
              <User className="size-3.5" />
            ) : activeNode.kind === "project" ? (
              <FolderGit2 className="size-3.5" />
            ) : (
              <Coins className="size-3.5" />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate font-medium text-foreground">
                {activeNode.kind === "dev" ? `@${activeNode.label}` : activeNode.label}
              </span>
              <Badge variant="outline" className="font-mono text-[10px]">
                {activeNode.sub}
              </Badge>
            </div>
            <p className="truncate font-mono text-[11px] text-muted-foreground">
              {activeNode.metric}
            </p>
          </div>
        </div>

        <Link
          href={activeNode.href}
          className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1.5 font-medium text-foreground transition-colors hover:border-brand/50 hover:text-brand"
        >
          {t("common.details")} <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
    </div>
  );
}
