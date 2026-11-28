import { clusterApiUrl, PublicKey } from "@solana/web3.js";

export type SolanaCluster = "devnet" | "testnet" | "mainnet-beta";

export function getSolanaNetwork(): SolanaCluster {
  const raw = (process.env.NEXT_PUBLIC_SOLANA_NETWORK ?? "devnet").trim().toLowerCase();
  if (raw === "mainnet" || raw === "mainnet-beta") return "mainnet-beta";
  if (raw === "testnet") return "testnet";
  return "devnet";
}

export function getSolanaRpcEndpoint(cluster: SolanaCluster = getSolanaNetwork()): string {
  const custom = (process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "").trim();
  if (custom.startsWith("http://") || custom.startsWith("https://")) {
    return custom;
  }
  return clusterApiUrl(cluster);
}

export function getSolanaNetworkLabel(cluster: SolanaCluster): string {
  if (cluster === "mainnet-beta") return "Solana Mainnet";
  if (cluster === "testnet") return "Solana Testnet";
  return "Solana Devnet";
}

export function getSolanaShortClusterBadge(cluster: SolanaCluster): string {
  if (cluster === "mainnet-beta") return "MAINNET";
  if (cluster === "testnet") return "TESTNET";
  return "DEVNET";
}

export function isValidSolanaAddress(address: string): boolean {
  const trimmed = address.trim();
  if (trimmed.length < 32 || trimmed.length > 44) return false;
  try {
    const pk = new PublicKey(trimmed);
    return pk.toBytes().length === 32;
  } catch {
    return false;
  }
}

export function shortenSolanaAddress(address: string, chars = 4): string {
  const trimmed = address.trim();
  if (trimmed.length <= chars * 2 + 3) return trimmed;
  return `${trimmed.slice(0, chars)}…${trimmed.slice(-chars)}`;
}

export function getSolanaExplorerAddressUrl(address: string, cluster: SolanaCluster): string {
  const base = `https://explorer.solana.com/address/${encodeURIComponent(address)}`;
  return cluster === "mainnet-beta" ? base : `${base}?cluster=${cluster}`;
}
