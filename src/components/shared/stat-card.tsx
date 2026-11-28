"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = "brand",
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: "brand" | "violet" | "success" | "warning";
  className?: string;
}) {
  const numericTarget = typeof value === "number" ? value : null;
  const [displayNum, setDisplayNum] = useState<number>(numericTarget ?? 0);

  useEffect(() => {
    if (numericTarget === null) return;
    if (numericTarget === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDisplayNum(0);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const duration = 420;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayNum(Math.round(numericTarget * eased));
      if (p < 1) raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [numericTarget]);

  const iconColors = {
    brand: "text-brand bg-brand/10 border-brand/25",
    violet: "text-violet bg-violet/10 border-violet/25",
    success: "text-success bg-success/10 border-success/25",
    warning: "text-warning bg-warning/10 border-warning/25",
  }[accent];

  return (
    <Card className={cn("group relative overflow-hidden p-4 sm:p-5 hover:border-input", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-md border transition-colors",
            iconColors,
          )}
        >
          <Icon className="size-3.5" />
        </span>
      </div>
      <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground sm:text-3xl">
        {numericTarget !== null ? displayNum : value}
      </p>
      {hint && <p className="mt-1.5 truncate text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}
