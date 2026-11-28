"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import type { GraphModel } from "@/lib/graph";

const DynamicGraph = dynamic(
  () => import("./network-graph").then((m) => m.NetworkGraph),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[68dvh] min-h-[440px] w-full rounded-md" />,
  },
);

export function LazyNetworkGraphPageClient({ model }: { model: GraphModel }) {
  return <DynamicGraph model={model} />;
}
