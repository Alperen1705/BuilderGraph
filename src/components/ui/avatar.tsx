/* eslint-disable @next/next/no-img-element */
import { cn, initials } from "@/lib/utils";

const PALETTE = ["#3b3f5c", "#2f4a45", "#53423a", "#3d3a54", "#2f4458", "#4a3a48"];

function colorFor(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length]!;
}

interface AvatarProps {
  name: string;
  src?: string | null;
  className?: string;
  rounded?: "full" | "md";
}

/** Shows the image when available, otherwise deterministic initials. No remote lookups for demo users. */
export function Avatar({ name, src, className, rounded = "full" }: AvatarProps) {
  const shape = rounded === "full" ? "rounded-full" : "rounded-lg";
  if (src) {
    return <img src={src} alt={`${name} avatar`} className={cn("size-10 object-cover", shape, className)} />;
  }
  return (
    <div
      aria-label={`${name} avatar`}
      className={cn("flex size-10 shrink-0 items-center justify-center text-sm font-semibold text-white/90", shape, className)}
      style={{ background: colorFor(name) }}
    >
      {initials(name)}
    </div>
  );
}
