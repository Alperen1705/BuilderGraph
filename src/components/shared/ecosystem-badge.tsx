import { Badge } from "@/components/ui/badge";
import { ECOSYSTEMS } from "@/lib/ecosystems";

export function EcosystemBadge({ slug }: { slug: string }) {
  const eco = ECOSYSTEMS.find((e) => e.slug === slug);
  return (
    <Badge variant="outline" className="gap-1.5">
      <span className="size-1.5 rounded-full" style={{ background: eco?.color ?? "#888" }} />
      {eco?.name ?? slug}
    </Badge>
  );
}
