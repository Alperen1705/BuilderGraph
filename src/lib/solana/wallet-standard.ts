"use client";

import { PublicKey } from "@solana/web3.js";

/**
 * Browser-safe Solana Wallet Standard & Legacy Provider Adapter Layer.
 *
 * Security guarantees:
 * - Read-only public identity: connects ONLY to read the user's public Base58 address.
 * - NEVER requests seed phrases or private keys.
 * - NEVER automatically signs messages or transactions, and NEVER transfers funds.
 */

export type WalletErrorCode =
  | "rejected"
  | "not_installed"
  | "connection_failed"
  | "rpc_error";

export interface InjectedSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
  publicKey?: { toBase58?: () => string; toString?: () => string } | null;
  isConnected?: boolean;
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{
    publicKey?: { toBase58?: () => string; toString?: () => string };
  } | boolean | void>;
  disconnect: () => Promise<void> | void;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  off?: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
}

interface StandardWalletAccount {
  address: string;
  chains?: readonly string[];
}

interface StandardConnectFeature {
  "standard:connect": {
    connect: (input?: { silent?: boolean }) => Promise<{ accounts: readonly StandardWalletAccount[] }>;
  };
}

interface StandardDisconnectFeature {
  "standard:disconnect"?: {
    disconnect: () => Promise<void>;
  };
}

interface StandardEventsFeature {
  "standard:events"?: {
    on: (
      event: "change",
      listener: (props: { accounts?: readonly StandardWalletAccount[] }) => void,
    ) => () => void;
  };
}

export interface StandardWallet {
  name: string;
  icon?: string;
  chains?: readonly string[];
  accounts?: readonly StandardWalletAccount[];
  features: Record<string, unknown> &
    Partial<StandardConnectFeature> &
    StandardDisconnectFeature &
    StandardEventsFeature;
}

export interface DetectedWalletOption {
  id: string;
  name: string;
  installed: boolean;
  installUrl: string;
  mobileBrowseUrl: (targetHref: string, origin: string) => string | null;
  iconUrl?: string;
  kind: "phantom" | "solflare" | "standard";
  injected?: InjectedSolanaProvider;
  standard?: StandardWallet;
}

declare global {
  interface Window {
    phantom?: { solana?: InjectedSolanaProvider };
    solflare?: InjectedSolanaProvider;
    solana?: InjectedSolanaProvider & { providers?: InjectedSolanaProvider[] };
  }
}

const standardRegistry = new Map<string, StandardWallet>();
let standardInitialized = false;

function initWalletStandardDiscovery() {
  if (typeof window === "undefined" || standardInitialized) return;
  standardInitialized = true;

  const register = (...wallets: StandardWallet[]) => {
    for (const w of wallets) {
      if (!w || typeof w.name !== "string" || !w.features) continue;
      const supportsSolana =
        Array.isArray(w.chains) && w.chains.some((c) => String(c).startsWith("solana:"));
      const hasConnect = Boolean(w.features["standard:connect"]);
      if (supportsSolana && hasConnect) {
        standardRegistry.set(w.name.toLowerCase(), w);
      }
    }
  };

  try {
    const navWallets = (navigator as unknown as {
      wallets?: {
        get?: () => readonly StandardWallet[];
        on?: (event: string, cb: (...w: StandardWallet[]) => void) => void;
      };
    }).wallets;
    if (navWallets?.get) {
      register(...navWallets.get());
    }
    if (navWallets?.on) {
      navWallets.on("register", (...w: StandardWallet[]) => register(...w));
    }
  } catch {
    // Ignore restricted navigator environments
  }

  try {
    window.addEventListener("wallet-standard:register-wallet", ((event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (typeof detail === "function") {
        detail({ register });
      }
    }) as EventListener);

    window.dispatchEvent(
      new CustomEvent("wallet-standard:app-ready", {
        detail: { register },
      }),
    );
  } catch {
    // Ignore custom event errors
  }
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function getPhantomInjected(): InjectedSolanaProvider | undefined {
  if (typeof window === "undefined") return undefined;
  if (window.phantom?.solana?.isPhantom) return window.phantom.solana;
  if (window.solana?.isPhantom && !window.solana?.isSolflare) return window.solana;
  const fromList = window.solana?.providers?.find((p) => p.isPhantom);
  return fromList;
}

function getSolflareInjected(): InjectedSolanaProvider | undefined {
  if (typeof window === "undefined") return undefined;
  if (window.solflare?.isSolflare) return window.solflare;
  if (window.solana?.isSolflare) return window.solana;
  const fromList = window.solana?.providers?.find((p) => p.isSolflare);
  return fromList;
}

export function detectSolanaWallets(): DetectedWalletOption[] {
  initWalletStandardDiscovery();

  const phantomInjected = getPhantomInjected();
  const phantomStandard = standardRegistry.get("phantom");
  const solflareInjected = getSolflareInjected();
  const solflareStandard = standardRegistry.get("solflare");

  const options: DetectedWalletOption[] = [
    {
      id: "phantom",
      name: "Phantom",
      kind: "phantom",
      installed: Boolean(phantomInjected || phantomStandard),
      installUrl: "https://phantom.app/download",
      iconUrl: phantomStandard?.icon,
      injected: phantomInjected,
      standard: phantomStandard,
      mobileBrowseUrl: (targetHref, origin) =>
        `https://phantom.app/ul/browse/${encodeURIComponent(targetHref)}?ref=${encodeURIComponent(origin)}`,
    },
    {
      id: "solflare",
      name: "Solflare",
      kind: "solflare",
      installed: Boolean(solflareInjected || solflareStandard),
      installUrl: "https://solflare.com/download",
      iconUrl: solflareStandard?.icon,
      injected: solflareInjected,
      standard: solflareStandard,
      mobileBrowseUrl: (targetHref, origin) =>
        `https://solflare.com/ul/v1/browse/${encodeURIComponent(targetHref)}?ref=${encodeURIComponent(origin)}`,
    },
  ];

  // Include any additional Wallet Standard compatible Solana wallets (Backpack, Brave, Glow, OKX, etc.)
  for (const [key, stdWallet] of standardRegistry.entries()) {
    if (key === "phantom" || key === "solflare") continue;
    const id = `standard:${key.replace(/[^a-z0-9_-]/g, "-")}`;
    options.push({
      id,
      name: stdWallet.name,
      kind: "standard",
      installed: true,
      installUrl: "https://solana.com/ecosystem/explore?categories=wallet",
      iconUrl: stdWallet.icon,
      standard: stdWallet,
      mobileBrowseUrl: () => null,
    });
  }

  return options;
}

export function extractAddress(raw: unknown): string | null {
  if (!raw) return null;
  let candidate: string | null = null;
  if (typeof raw === "string") {
    candidate = raw;
  } else if (typeof raw === "object") {
    const pkObj = raw as { toBase58?: () => string; toString?: () => string };
    if (typeof pkObj.toBase58 === "function") candidate = pkObj.toBase58();
    else if (typeof pkObj.toString === "function") candidate = pkObj.toString();
  }
  if (!candidate) return null;
  try {
    return new PublicKey(candidate).toBase58();
  } catch {
    return null;
  }
}

export function classifyWalletError(err: unknown): {
  code: WalletErrorCode;
  detail: string;
} {
  const codeNum =
    typeof err === "object" && err !== null && "code" in err
      ? Number((err as { code?: unknown }).code)
      : NaN;
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : "Wallet connection failed";

  if (
    codeNum === 4001 ||
    /reject|denied|cancel|declined|closed by user|user disapproved/i.test(msg)
  ) {
    return { code: "rejected", detail: msg };
  }
  return { code: "connection_failed", detail: msg };
}

export async function connectDetectedWallet(
  option: DetectedWalletOption,
  opts?: { silent?: boolean },
): Promise<{ address: string }> {
  // Prefer injected provider for Phantom/Solflare so accountChanged/disconnect events bind reliably
  if (option.injected) {
    const res = await option.injected.connect(
      opts?.silent ? { onlyIfTrusted: true } : undefined,
    );
    const fromReturn =
      typeof res === "object" && res !== null && "publicKey" in res
        ? extractAddress((res as { publicKey?: unknown }).publicKey)
        : null;
    const fromProp = extractAddress(option.injected.publicKey);
    const address = fromReturn ?? fromProp;
    if (!address) {
      throw new Error("No public key returned by wallet adapter.");
    }
    return { address };
  }

  if (option.standard?.features["standard:connect"]) {
    const res = await option.standard.features["standard:connect"].connect(
      opts?.silent ? { silent: true } : undefined,
    );
    const firstSolAccount =
      res.accounts.find(
        (a) => !a.chains || a.chains.length === 0 || a.chains.some((c) => c.startsWith("solana:")),
      ) ?? res.accounts[0];
    const address = extractAddress(firstSolAccount?.address);
    if (!address) {
      throw new Error("No Solana public address returned by standard wallet.");
    }
    return { address };
  }

  const notInstalled = new Error("Wallet extension not installed");
  (notInstalled as Error & { walletNotInstalled?: boolean }).walletNotInstalled = true;
  throw notInstalled;
}

export async function disconnectDetectedWallet(option?: DetectedWalletOption): Promise<void> {
  if (!option) return;
  try {
    if (option.injected) {
      await option.injected.disconnect();
      return;
    }
    if (option.standard?.features["standard:disconnect"]) {
      await option.standard.features["standard:disconnect"].disconnect();
    }
  } catch {
    // Ignore disconnect cleanup errors
  }
}

export async function signMessageWithWallet(
  option: DetectedWalletOption,
  message: string,
  address: string,
): Promise<Uint8Array> {
  const messageBytes = new TextEncoder().encode(message);

  // 1. Try Wallet Standard solana:signMessage
  const signFeature = option.standard?.features["solana:signMessage"] as
    | {
        signMessage: (input: {
          account: { address: string; publicKey: Uint8Array; chains: string[]; features: string[] };
          message: Uint8Array;
        }) => Promise<Array<{ signature: Uint8Array }>>;
      }
    | undefined;

  if (signFeature && option.standard?.accounts?.length) {
    const account =
      option.standard.accounts.find((a) => extractAddress(a.address) === address) ??
      option.standard.accounts[0];
    if (account) {
      const results = await signFeature.signMessage({
        account: account as unknown as {
          address: string;
          publicKey: Uint8Array;
          chains: string[];
          features: string[];
        },
        message: messageBytes,
      });
      if (results?.[0]?.signature) {
        return new Uint8Array(results[0].signature);
      }
    }
  }

  // 2. Fallback to injected Phantom/Solflare signMessage
  const injected = option.injected as
    | (typeof option.injected & {
        signMessage?: (
          msg: Uint8Array,
          display?: string,
        ) => Promise<{ signature: Uint8Array } | Uint8Array>;
      })
    | undefined;

  if (injected?.signMessage) {
    const res = await injected.signMessage(messageBytes, "utf8");
    if (res instanceof Uint8Array) return res;
    if (res && "signature" in res && res.signature) {
      return new Uint8Array(res.signature);
    }
  }

  throw new Error("Wallet does not support message signing.");
}
