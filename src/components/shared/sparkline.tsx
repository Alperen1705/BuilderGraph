import { cn } from "@/lib/utils";

const LANG_COLORS: Record<string, string> = {
  Rust: "var(--brand)",
  TypeScript: "var(--violet)",
  Solidity: "#64748b",
  Go: "var(--success)",
  Python: "var(--warning)",
  Move: "#22d3ee",
  "C#": "#a78bfa",
  JavaScript: "#eab308",
  SQL: "#94a3b8",
};

export function langColor(name: string): string {
  return LANG_COLORS[name] ?? "#64748b";
}

/** Compact inline SVG sparkline for project & repository commit momentum. */
export function Sparkline({
  values,
  color = "var(--brand)",
  className,
  height = 24,
  width = 76,
}: {
  values: number[];
  color?: string;
  className?: string;
  height?: number;
  width?: number;
}) {
  if (!values || values.length < 2) {
    return (
      <div
        className={cn("flex items-center justify-end font-mono text-[10px] text-muted-foreground/60", className)}
        style={{ width, height }}
        aria-hidden
      >
        —
      </div>
    );
  }

  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(max - min, 1);
  const pad = 2;

  const pts = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * (width - pad * 2);
    const y = height - pad - ((v - min) / span) * (height - pad * 2);
    return [x, y] as const;
  });

  const linePath = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L${pts.at(-1)![0].toFixed(1)},${height} L${pts[0]![0].toFixed(1)},${height} Z`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cn("shrink-0 overflow-visible", className)}
      aria-hidden
    >
      <path d={areaPath} fill={color} fillOpacity="0.12" />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={pts.at(-1)![0]}
        cy={pts.at(-1)![1]}
        r="2"
        fill={color}
      />
    </svg>
  );
}

/** Compact horizontal stacked bar showing a developer's programming language byte distribution. */
export function LanguageSpectrumBar({
  languages,
  className,
}: {
  languages: { name: string; percent: number }[];
  className?: string;
}) {
  if (!languages || languages.length === 0) return null;
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
        {languages.slice(0, 5).map((l) => (
          <div
            key={l.name}
            style={{ width: `${Math.max(l.percent, 3)}%`, background: langColor(l.name) }}
            title={`${l.name}: ${l.percent}%`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        {languages.slice(0, 3).map((l) => (
          <span key={l.name} className="inline-flex items-center gap-1">
            <span className="size-1.5 rounded-full" style={{ background: langColor(l.name) }} />
            <span>{l.name}</span>
            <span className="font-mono text-[10px] opacity-75">{l.percent}%</span>
          </span>
        ))}
      </div>
    </div>
  );
}
