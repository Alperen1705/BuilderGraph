import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  href = "/",
  collapsed = false,
}: {
  className?: string;
  href?: string;
  collapsed?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label="BuilderGraph"
      className={cn(
        "group inline-flex items-center gap-2.5 font-semibold tracking-tight text-foreground",
        className,
      )}
    >
      <span className="relative flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-card-elevated shadow-xs transition-colors group-hover:border-brand/50">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden>
          <path
            d="M6.5 7.5L12 4.5L17.5 7.5V16.5L12 19.5L6.5 16.5V7.5Z"
            stroke="var(--violet)"
            strokeWidth="1.5"
            strokeOpacity="0.85"
          />
          <path d="M6.5 7.5L12 12L17.5 7.5M12 12V19.5" stroke="var(--brand)" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="2" fill="var(--brand)" />
        </svg>
      </span>
      {!collapsed && (
        <span className="flex items-center gap-1.5">
          <span>BuilderGraph</span>
        </span>
      )}
    </Link>
  );
}
