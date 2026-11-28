"use client";

import "@xyflow/react/dist/style.css";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeMouseHandler,
  type NodeProps,
} from "@xyflow/react";
import { ArrowUpRight, FolderGit2, Globe2, RotateCcw, Search, User } from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { EmptyState } from "@/components/shared/states";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { ECOSYSTEMS } from "@/lib/ecosystems";
import type { GraphModel } from "@/lib/graph";
import { cn } from "@/lib/utils";

type DevData = {
  label: string;
  username: string;
  avatarUrl: string | null;
  projectCount: number;
  dim: boolean;
  active: boolean;
};
type ProjectData = {
  label: string;
  slug: string;
  category: string;
  contributorCount: number;
  dim: boolean;
  active: boolean;
};
type EcoData = {
  label: string;
  slug: string;
  color: string;
  projectCount: number;
  dim: boolean;
  active: boolean;
};

type DevNode = Node<DevData, "dev">;
type ProjectNode = Node<ProjectData, "project">;
type EcoNode = Node<EcoData, "eco">;
type AnyGraphNode = DevNode | ProjectNode | EcoNode;

const centerHandle = { left: "50%", top: "50%", opacity: 0, pointerEvents: "none" as const };

function DevNodeView({ data }: NodeProps<DevNode>) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md border bg-card py-1 pl-1.5 pr-3 shadow-xs transition-all duration-150",
        data.active
          ? "border-brand bg-card-elevated ring-2 ring-brand/35"
          : "border-border hover:border-brand/50",
        data.dim && "opacity-20",
      )}
    >
      <Avatar name={data.label} src={data.avatarUrl} className="size-6 text-[10px]" />
      <div className="leading-tight">
        <p className="text-xs font-medium text-foreground">{data.label}</p>
        <p className="font-mono text-[9px] text-brand">@{data.username}</p>
      </div>
      <Handle type="source" position={Position.Top} style={centerHandle} isConnectable={false} />
      <Handle id="c-s" type="source" position={Position.Bottom} style={centerHandle} isConnectable={false} />
      <Handle id="c-t" type="target" position={Position.Bottom} style={centerHandle} isConnectable={false} />
    </div>
  );
}

function ProjectNodeView({ data }: NodeProps<ProjectNode>) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-md border bg-card-elevated px-3 py-2 shadow-xs transition-all duration-150",
        data.active
          ? "border-violet ring-2 ring-violet/35"
          : "border-violet/40 hover:border-violet/70",
        data.dim && "opacity-20",
      )}
    >
      <span className="flex size-7 items-center justify-center rounded-sm border border-violet/30 bg-violet/10 text-violet">
        <FolderGit2 className="size-3.5" />
      </span>
      <div className="leading-tight">
        <p className="text-xs font-semibold text-foreground">{data.label}</p>
        <p className="font-mono text-[10px] text-muted-foreground">
          {data.category} · {data.contributorCount}d
        </p>
      </div>
      <Handle type="target" position={Position.Top} style={centerHandle} isConnectable={false} />
      <Handle id="s" type="source" position={Position.Top} style={centerHandle} isConnectable={false} />
      <Handle id="t" type="target" position={Position.Bottom} style={centerHandle} isConnectable={false} />
    </div>
  );
}

function EcoNodeView({ data }: NodeProps<EcoNode>) {
  const { t } = useI18n();
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md border border-dashed bg-surface px-3 py-2 shadow-xs transition-all duration-150",
        data.active ? "border-foreground ring-2 ring-foreground/20" : "border-input",
        data.dim && "opacity-20",
      )}
    >
      <span className="size-2.5 rounded-xs" style={{ background: data.color }} />
      <div className="leading-tight">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
          {data.label}
        </p>
        <p className="font-mono text-[9px] text-muted-foreground">
          {t("dashboard.projectsCount", { n: data.projectCount })}
        </p>
      </div>
      <Handle type="target" position={Position.Top} style={centerHandle} isConnectable={false} />
    </div>
  );
}

const nodeTypes = { dev: DevNodeView, project: ProjectNodeView, eco: EcoNodeView };

/** Concentric multi-ring radial layout: Ecosystem hubs at center, Projects on inner ring, Developers on outer ring. */
function layout(model: GraphModel, includeEcosystems: boolean) {
  const pos = new Map<string, { x: number; y: number }>();
  if (model.projects.length === 0) return pos;

  if (includeEcosystems) {
    const ecoCount = model.ecosystems.length;
    model.ecosystems.forEach((e, i) => {
      if (ecoCount === 1) {
        pos.set(`eco:${e.slug}`, { x: 0, y: 0 });
      } else {
        const a = (i / ecoCount) * Math.PI * 2 - Math.PI / 2;
        pos.set(`eco:${e.slug}`, { x: Math.cos(a) * 95, y: Math.sin(a) * 95 });
      }
    });
  }

  const projAngle = new Map<string, number>();
  const pr = Math.max(220, model.projects.length * 40);
  model.projects.forEach((p, i) => {
    const a = (i / model.projects.length) * Math.PI * 2 - Math.PI / 2;
    projAngle.set(p.slug, a);
    pos.set(`p:${p.slug}`, { x: Math.cos(a) * pr, y: Math.sin(a) * pr });
  });

  const meanAngle = (username: string) => {
    const angles = model.links
      .filter((l) => l.developer === username)
      .map((l) => projAngle.get(l.project) ?? 0);
    if (angles.length === 0) return 0;
    const x = angles.reduce((s, a) => s + Math.cos(a), 0);
    const y = angles.reduce((s, a) => s + Math.sin(a), 0);
    return Math.atan2(y, x);
  };
  const ordered = [...model.developers].sort(
    (a, b) => meanAngle(a.username) - meanAngle(b.username),
  );
  const dr = pr + 245;
  ordered.forEach((d, i) => {
    const a = (i / Math.max(1, ordered.length)) * Math.PI * 2 - Math.PI / 2;
    pos.set(`d:${d.username}`, { x: Math.cos(a) * dr * 1.14, y: Math.sin(a) * dr });
  });
  return pos;
}

function NetworkGraphInner({ model }: { model: GraphModel }) {
  const { t } = useI18n();
  const router = useRouter();
  const rf = useReactFlow();

  const [ecosystem, setEcosystem] = useState("");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [showEcosystems, setShowEcosystems] = useState(true);
  const [showShared, setShowShared] = useState(true);
  const [showCollab, setShowCollab] = useState(false);

  const categories = useMemo(
    () => [...new Set(model.projects.map((p) => p.category))].sort(),
    [model.projects],
  );

  const filtered = useMemo<GraphModel>(() => {
    const projects = model.projects.filter((p) => {
      if (ecosystem && p.ecosystem !== ecosystem) return false;
      if (category && p.category !== category) return false;
      return true;
    });
    const slugs = new Set(projects.map((p) => p.slug));
    const links = model.links.filter((l) => slugs.has(l.project));
    const devs = new Set(links.map((l) => l.developer));
    const activeEcos = new Set(projects.map((p) => p.ecosystem));

    return {
      ecosystems: model.ecosystems
        .filter((e) => activeEcos.has(e.slug))
        .map((e) => ({
          ...e,
          projectCount: projects.filter((p) => p.ecosystem === e.slug).length,
        })),
      projects,
      links,
      developers: model.developers.filter((d) => devs.has(d.username)),
      shared: model.shared.filter((s) => slugs.has(s.a) && slugs.has(s.b)),
      collaborations: model.collaborations
        .map((c) => ({
          ...c,
          sharedProjects: c.sharedProjects.filter((s) => slugs.has(s)),
        }))
        .filter((c) => c.sharedProjects.length > 0 && devs.has(c.devA) && devs.has(c.devB)),
    };
  }, [model, ecosystem, category]);

  const positions = useMemo(
    () => layout(filtered, showEcosystems),
    [filtered, showEcosystems],
  );

  const focusId = selected ?? hovered;

  const neighbours = useMemo(() => {
    if (!focusId) return null;
    const set = new Set([focusId]);
    for (const l of filtered.links) {
      const d = `d:${l.developer}`;
      const p = `p:${l.project}`;
      if (d === focusId) set.add(p);
      if (p === focusId) set.add(d);
    }
    if (showEcosystems) {
      for (const p of filtered.projects) {
        const pid = `p:${p.slug}`;
        const eid = `eco:${p.ecosystem}`;
        if (pid === focusId) set.add(eid);
        if (eid === focusId) set.add(pid);
      }
    }
    if (focusId.startsWith("p:") && showShared) {
      const slug = focusId.slice(2);
      for (const s of filtered.shared) {
        if (s.a === slug) set.add(`p:${s.b}`);
        if (s.b === slug) set.add(`p:${s.a}`);
      }
    }
    if (focusId.startsWith("d:") && showCollab) {
      const handle = focusId.slice(2);
      for (const c of filtered.collaborations) {
        if (c.devA === handle) set.add(`d:${c.devB}`);
        if (c.devB === handle) set.add(`d:${c.devA}`);
      }
    }
    return set;
  }, [focusId, filtered, showEcosystems, showShared, showCollab]);

  const q = query.trim().toLowerCase();

  const nodes = useMemo<AnyGraphNode[]>(() => {
    const dimmed = (id: string, label: string) => {
      if (neighbours) return !neighbours.has(id);
      if (q) return !label.toLowerCase().includes(q);
      return false;
    };
    const ecoNodes: EcoNode[] = showEcosystems
      ? filtered.ecosystems.map((e) => ({
          id: `eco:${e.slug}`,
          type: "eco",
          position: positions.get(`eco:${e.slug}`) ?? { x: 0, y: 0 },
          data: {
            label: e.name,
            slug: e.slug,
            color: e.color,
            projectCount: e.projectCount,
            dim: dimmed(`eco:${e.slug}`, e.name),
            active: focusId === `eco:${e.slug}`,
          },
        }))
      : [];

    return [
      ...ecoNodes,
      ...filtered.projects.map<ProjectNode>((p) => ({
        id: `p:${p.slug}`,
        type: "project",
        position: positions.get(`p:${p.slug}`) ?? { x: 0, y: 0 },
        data: {
          label: p.name,
          slug: p.slug,
          category: p.category,
          contributorCount: p.contributorCount,
          dim: dimmed(`p:${p.slug}`, p.name),
          active: focusId === `p:${p.slug}`,
        },
      })),
      ...filtered.developers.map<DevNode>((d) => ({
        id: `d:${d.username}`,
        type: "dev",
        position: positions.get(`d:${d.username}`) ?? { x: 0, y: 0 },
        data: {
          label: d.name,
          username: d.username,
          avatarUrl: d.avatarUrl,
          projectCount: d.projectCount,
          dim: dimmed(`d:${d.username}`, `${d.name} ${d.username}`),
          active: focusId === `d:${d.username}`,
        },
      })),
    ];
  }, [filtered, positions, neighbours, focusId, q, showEcosystems]);

  const edges = useMemo<Edge[]>(() => {
    const out: Edge[] = [];

    if (showEcosystems) {
      for (const p of filtered.projects) {
        const hot = focusId === `p:${p.slug}` || focusId === `eco:${p.ecosystem}`;
        out.push({
          id: `eco-e:${p.slug}:${p.ecosystem}`,
          source: `p:${p.slug}`,
          sourceHandle: "s",
          target: `eco:${p.ecosystem}`,
          type: "straight",
          style: {
            stroke: hot ? "var(--violet)" : "var(--edge)",
            strokeWidth: hot ? 1.4 : 1,
            opacity: neighbours && !hot ? 0.08 : 0.65,
          },
        });
      }
    }

    for (const l of filtered.links) {
      const hot =
        !!neighbours &&
        neighbours.has(`d:${l.developer}`) &&
        neighbours.has(`p:${l.project}`) &&
        (focusId === `d:${l.developer}` || focusId === `p:${l.project}`);
      out.push({
        id: `e:${l.developer}:${l.project}`,
        source: `d:${l.developer}`,
        target: `p:${l.project}`,
        type: "straight",
        animated: hot,
        style: {
          stroke: hot ? "var(--brand)" : "var(--edge)",
          strokeWidth: Math.min(1.1 + l.commits / 160, 3.2),
          opacity: neighbours && !hot ? 0.1 : 0.85,
        },
      });
    }

    if (showShared) {
      for (const s of filtered.shared) {
        const hot = focusId === `p:${s.a}` || focusId === `p:${s.b}`;
        out.push({
          id: `s:${s.a}:${s.b}`,
          source: `p:${s.a}`,
          sourceHandle: "s",
          target: `p:${s.b}`,
          targetHandle: "t",
          type: "straight",
          label:
            s.developers.length > 1
              ? t("graph.sharedLabel", { n: s.developers.length })
              : undefined,
          labelStyle: { fill: "var(--muted-foreground)", fontSize: 10 },
          labelBgStyle: { fill: "var(--background)" },
          style: {
            stroke: "var(--violet)",
            strokeDasharray: "5 4",
            strokeWidth: 1.2,
            opacity: neighbours ? (hot ? 0.9 : 0.06) : 0.35,
          },
        });
      }
    }

    if (showCollab) {
      for (const c of filtered.collaborations) {
        const hot = focusId === `d:${c.devA}` || focusId === `d:${c.devB}`;
        out.push({
          id: `col:${c.devA}:${c.devB}`,
          source: `d:${c.devA}`,
          sourceHandle: "c-s",
          target: `d:${c.devB}`,
          targetHandle: "c-t",
          type: "straight",
          style: {
            stroke: "var(--brand)",
            strokeDasharray: "3 4",
            strokeWidth: 1.1,
            opacity: neighbours ? (hot ? 0.85 : 0.05) : 0.28,
          },
        });
      }
    }

    return out;
  }, [filtered, neighbours, focusId, showEcosystems, showShared, showCollab, t]);

  const open = useCallback(
    (id: string) => {
      if (id.startsWith("p:")) router.push(`/projects/${id.slice(2)}`);
      else if (id.startsWith("d:")) router.push(`/developers/${id.slice(2)}`);
      else if (id.startsWith("eco:")) {
        setEcosystem((cur) => (cur === id.slice(4) ? "" : id.slice(4)));
        setSelected(null);
      }
    },
    [router],
  );

  const onNodeClick: NodeMouseHandler = useCallback(
    (_, node) => setSelected((s) => (s === node.id ? null : node.id)),
    [],
  );
  const onNodeDoubleClick: NodeMouseHandler = useCallback(
    (_, node) => open(node.id),
    [open],
  );
  const onNodeMouseEnter: NodeMouseHandler = useCallback(
    (_, node) => setHovered(node.id),
    [],
  );
  const onNodeMouseLeave: NodeMouseHandler = useCallback(() => setHovered(null), []);

  function resetMap() {
    setQuery("");
    setEcosystem("");
    setCategory("");
    setSelected(null);
    setHovered(null);
    window.requestAnimationFrame(() => {
      rf.fitView({ padding: 0.16, duration: 260 });
    });
  }

  const resolveNodeDetails = useCallback(
    (nodeId: string | null) => {
      if (!nodeId) return null;
      if (nodeId.startsWith("eco:")) {
        const e = filtered.ecosystems.find((x) => x.slug === nodeId.slice(4));
        if (!e) return null;
        return {
          id: nodeId,
          kind: t("graph.nodeEcosystem"),
          title: e.name,
          sub: e.slug.toUpperCase(),
          lines: [t("dashboard.projectsCount", { n: e.projectCount }), ""],
          href: `/projects`,
        };
      }
      if (nodeId.startsWith("p:")) {
        const p = filtered.projects.find((x) => x.slug === nodeId.slice(2));
        if (!p) return null;
        const devs = filtered.links
          .filter((l) => l.project === p.slug)
          .map((l) => filtered.developers.find((d) => d.username === l.developer)?.name)
          .filter(Boolean);
        return {
          id: nodeId,
          kind: t("graph.nodeProject"),
          title: p.name,
          sub: `${p.category} · ${p.ecosystem}`,
          lines: [t("projects.contributorsCount", { n: devs.length }), devs.slice(0, 5).join(", ")],
          href: `/projects/${p.slug}`,
        };
      }
      const d = filtered.developers.find((x) => x.username === nodeId.slice(2));
      if (!d) return null;
      const ps = filtered.links
        .filter((l) => l.developer === d.username)
        .map((l) => filtered.projects.find((p) => p.slug === l.project)?.name)
        .filter(Boolean);
      return {
        id: nodeId,
        kind: t("graph.nodeDeveloper"),
        title: d.name,
        sub: `@${d.username}`,
        lines: [t("dashboard.projectsCount", { n: ps.length }), ps.join(", ")],
        href: `/developers/${d.username}`,
      };
    },
    [filtered, t],
  );

  const selectedInfo = useMemo(() => resolveNodeDetails(selected), [selected, resolveNodeDetails]);
  const hoveredInfo = useMemo(
    () => (!selected && hovered ? resolveNodeDetails(hovered) : null),
    [selected, hovered, resolveNodeDetails],
  );

  return (
    <div className="space-y-3">
      {/* Graph Control Deck */}
      <div className="surface-card flex flex-wrap items-center gap-2.5 rounded-md border border-border p-3.5">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("graph.searchPlaceholder")}
            className="pl-9"
            aria-label={t("graph.searchPlaceholder")}
          />
        </div>
        <div className="w-40">
          <Select
            value={ecosystem}
            onChange={(e) => {
              setEcosystem(e.target.value);
              setSelected(null);
            }}
            aria-label={t("graph.allEcosystems")}
          >
            <option value="">{t("graph.allEcosystems")}</option>
            {ECOSYSTEMS.map((e) => (
              <option key={e.slug} value={e.slug}>
                {e.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-40">
          <Select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setSelected(null);
            }}
            aria-label={t("graph.allCategories")}
          >
            <option value="">{t("graph.allCategories")}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={showEcosystems}
            onChange={(e) => setShowEcosystems(e.target.checked)}
            className="size-3.5 accent-brand"
          />
          {t("graph.showEcosystems")}
        </label>
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={showShared}
            onChange={(e) => setShowShared(e.target.checked)}
            className="size-3.5 accent-violet"
          />
          {t("graph.showShared")}
        </label>
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={showCollab}
            onChange={(e) => setShowCollab(e.target.checked)}
            className="size-3.5 accent-brand"
          />
          {t("graph.showCollab")}
        </label>

        <Button type="button" variant="secondary" size="sm" className="ml-auto" onClick={resetMap}>
          <RotateCcw className="size-3.5" /> {t("graph.resetMap")}
        </Button>
      </div>

      {filtered.links.length === 0 ? (
        <EmptyState title={t("graph.emptyTitle")} description={t("graph.emptyDescription")} />
      ) : (
        <div className="tech-corners surface-card relative h-[70dvh] min-h-[440px] overflow-hidden rounded-md border border-border bg-grid">
          {/* Top Telemetry Overlay */}
          <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-sm border border-border bg-surface/90 px-2.5 py-1 font-mono text-[11px] text-muted-foreground backdrop-blur">
              {t("graph.stats", {
                devs: filtered.developers.length,
                projects: filtered.projects.length,
                links: filtered.links.length,
              })}
            </span>

            {hoveredInfo ? (
              <div className="rounded-sm border border-brand/40 bg-surface/95 px-3 py-1.5 text-xs shadow-md backdrop-blur">
                <span className="font-mono text-[10px] uppercase text-brand">
                  {hoveredInfo.kind} ·{" "}
                </span>
                <span className="font-semibold text-foreground">{hoveredInfo.title}</span>
                <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                  {hoveredInfo.lines[0]}
                </span>
              </div>
            ) : (
              <span className="hidden rounded-sm border border-border bg-surface/85 px-2.5 py-1 font-mono text-[10px] text-muted-foreground sm:inline">
                {t("graph.hoverHint")}
              </span>
            )}
          </div>

          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodeClick={onNodeClick}
            onNodeDoubleClick={onNodeDoubleClick}
            onNodeMouseEnter={onNodeMouseEnter}
            onNodeMouseLeave={onNodeMouseLeave}
            onPaneClick={() => setSelected(null)}
            nodesConnectable={false}
            elementsSelectable
            fitView
            fitViewOptions={{ padding: 0.16 }}
            minZoom={0.2}
            maxZoom={1.9}
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Lines} gap={36} size={1} color="var(--grid-line)" />
            <Controls showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              nodeColor={(n) =>
                n.type === "project" ? "var(--violet)" : n.type === "eco" ? "var(--success)" : "var(--brand)"
              }
              maskColor="var(--mask)"
              className="hidden sm:block"
            />
          </ReactFlow>

          {/* Locked Node Inspector Card */}
          {selectedInfo && (
            <div className="animate-modal-in absolute bottom-3 left-3 z-10 w-72 rounded-md border border-input bg-popover/95 p-4 shadow-xl backdrop-blur">
              <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-brand">
                {selectedInfo.id.startsWith("p:") ? (
                  <FolderGit2 className="size-3 text-violet" />
                ) : selectedInfo.id.startsWith("eco:") ? (
                  <Globe2 className="size-3 text-success" />
                ) : (
                  <User className="size-3 text-brand" />
                )}
                {selectedInfo.kind}
              </p>
              <p className="mt-1 font-semibold text-foreground">{selectedInfo.title}</p>
              <p className="font-mono text-xs text-muted-foreground">{selectedInfo.sub}</p>
              <p className="mt-2 text-xs font-medium text-foreground">{selectedInfo.lines[0]}</p>
              {selectedInfo.lines[1] && (
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {selectedInfo.lines[1]}
                </p>
              )}
              <Button
                size="sm"
                className="mt-3 w-full"
                onClick={() => router.push(selectedInfo.href)}
              >
                {t("graph.openNode", { kind: selectedInfo.kind.toLowerCase() })} <ArrowUpRight />
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Legend + Context Footnote */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-brand" /> {t("graph.legendDev")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-xs bg-violet" /> {t("graph.legendProj")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full border border-dashed border-foreground" />{" "}
            {t("graph.legendEco")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-brand" /> {t("graph.legendContrib")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t border-dashed border-violet" />{" "}
            {t("graph.legendShared")}
          </span>
        </div>
        <p>{t("graph.footnote")}</p>
      </div>
    </div>
  );
}

export function NetworkGraph({ model }: { model: GraphModel }) {
  return (
    <ReactFlowProvider>
      <NetworkGraphInner model={model} />
    </ReactFlowProvider>
  );
}
