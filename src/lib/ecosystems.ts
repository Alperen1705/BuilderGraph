import type { Ecosystem } from "@/lib/types";

/**
 * Ecosystem registry used for labels and colours. The database `ecosystems` table is the source
 * of truth; adding a chain only needs a row there plus (optionally) an entry here for its colour.
 */
export const ECOSYSTEMS: Ecosystem[] = [
  { slug: "solana", name: "Solana", color: "#9b7bff", active: true },
  { slug: "ethereum", name: "Ethereum", color: "#6f8cf0", active: false },
  { slug: "sui", name: "Sui", color: "#4da2ff", active: false },
  { slug: "aptos", name: "Aptos", color: "#2dd8a7", active: false },
];
