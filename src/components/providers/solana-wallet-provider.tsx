"use client";

import { Connection, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
} from "lucide-react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import {
  getSolanaExplorerAddressUrl,
  getSolanaNetwork,
  getSolanaNetworkLabel,
  getSolanaRpcEndpoint,
  getSolanaShortClusterBadge,
  shortenSolanaAddress,
  type SolanaCluster,
} from "@/lib/solana/config";
import {
  classifyWalletError,
  connectDetectedWallet,
  detectSolanaWallets,
  disconnectDetectedWallet,
  extractAddress,
  isMobileBrowser,
  signMessageWithWallet,
  type DetectedWalletOption,
  type WalletErrorCode,
} from "@/lib/solana/wallet-standard";
import { cn } from "@/lib/utils";

export type WalletConnectionStatus = "disconnected" | "connecting" | "connected" | "error";
export type RpcHealthStatus = "idle" | "loading" | "ready" | "error";
export type WalletVerificationStatus = "unverified" | "signing" | "verifying" | "verified" | "error";

const WALLET_PREF_STORAGE_KEY = "buildergraph_wallet_id";

interface SolanaWalletContextValue {
  status: WalletConnectionStatus;
  walletId: string | null;
  walletName: string | null;
  publicKey: string | null;
  network: SolanaCluster;
  rpcEndpoint: string;
  balanceSol: number | null;
  accountOwner: string | null;
  accountExecutable: boolean | null;
  slot: number | null;
  rpcStatus: RpcHealthStatus;
  rpcError: string | null;
  errorCode: WalletErrorCode | null;
  errorDetail: string | null;
  wallets: DetectedWalletOption[];
  modalOpen: boolean;
  openWalletModal: () => void;
  closeWalletModal: () => void;
  rescanWallets: () => void;
  connectWallet: (walletId: string) => Promise<boolean>;
  disconnectWallet: () => Promise<void>;
  refreshAccountInfo: () => Promise<void>;
  verificationStatus: WalletVerificationStatus;
  verifiedAddress: string | null;
  verificationError: string | null;
  verifyWallet: () => Promise<boolean>;
}

const SolanaWalletContext = createContext<SolanaWalletContextValue | null>(null);

function WalletBrandGlyph({ kind, iconUrl }: { kind: DetectedWalletOption["kind"]; iconUrl?: string }) {
  if (iconUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={iconUrl} alt="" className="size-5 rounded-xs object-contain" />;
  }
  if (kind === "phantom") {
    return (
      <span className="flex size-6 items-center justify-center rounded-sm border border-violet/40 bg-violet/15 font-mono text-[11px] font-bold text-violet">
        P
      </span>
    );
  }
  if (kind === "solflare") {
    return (
      <span className="flex size-6 items-center justify-center rounded-sm border border-warning/40 bg-warning/15 font-mono text-[11px] font-bold text-warning">
        S
      </span>
    );
  }
  return (
    <span className="flex size-6 items-center justify-center rounded-sm border border-brand/40 bg-brand/15 font-mono text-[11px] font-bold text-brand">
      W
    </span>
  );
}

export function SolanaWalletProvider({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const network = useMemo(() => getSolanaNetwork(), []);
  const rpcEndpoint = useMemo(() => getSolanaRpcEndpoint(network), [network]);
  const connection = useMemo(() => new Connection(rpcEndpoint, "confirmed"), [rpcEndpoint]);

  const [wallets, setWallets] = useState<DetectedWalletOption[]>([]);
  const [status, setStatus] = useState<WalletConnectionStatus>("disconnected");
  const [walletId, setWalletId] = useState<string | null>(null);
  const [walletName, setWalletName] = useState<string | null>(null);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<WalletErrorCode | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<WalletVerificationStatus>("unverified");
  const [verifiedAddress, setVerifiedAddress] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Public read-only RPC state
  const [balanceSol, setBalanceSol] = useState<number | null>(null);
  const [accountOwner, setAccountOwner] = useState<string | null>(null);
  const [accountExecutable, setAccountExecutable] = useState<boolean | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [rpcStatus, setRpcStatus] = useState<RpcHealthStatus>("idle");
  const [rpcError, setRpcError] = useState<string | null>(null);

  const activeOptionRef = useRef<DetectedWalletOption | undefined>(undefined);

  const rescanWallets = useCallback(() => {
    if (typeof window === "undefined") return;
    setWallets(detectSolanaWallets());
  }, []);

  const fetchOnChainIdentity = useCallback(
    async (address: string) => {
      setRpcStatus("loading");
      setRpcError(null);
      try {
        const pk = new PublicKey(address);
        const [lamports, acctInfo, currentSlot] = await Promise.all([
          connection.getBalance(pk),
          connection.getAccountInfo(pk),
          connection.getSlot(),
        ]);
        setBalanceSol(lamports / LAMPORTS_PER_SOL);
        setAccountOwner(acctInfo ? acctInfo.owner.toBase58() : "11111111111111111111111111111111");
        setAccountExecutable(acctInfo ? acctInfo.executable : false);
        setSlot(currentSlot);
        setRpcStatus("ready");
      } catch (err) {
        setRpcStatus("error");
        setRpcError(err instanceof Error ? err.message : t("wallet.rpcErrorDesc"));
      }
    },
    [connection, t],
  );

  // Detect wallets on mount & eagerly restore trusted session ONLY if previously connected
  useEffect(() => {
    const detected = detectSolanaWallets();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWallets(detected);

    const timer = window.setTimeout(() => {
      setWallets(detectSolanaWallets());
    }, 600);

    try {
      const savedId = window.localStorage.getItem(WALLET_PREF_STORAGE_KEY);
      if (savedId) {
        const opt = detected.find((w) => w.id === savedId && w.installed);
        if (opt) {
          connectDetectedWallet(opt, { silent: true })
            .then(({ address }) => {
              activeOptionRef.current = opt;
              setWalletId(opt.id);
              setWalletName(opt.name);
              setPublicKey(address);
              setStatus("connected");
              void fetchOnChainIdentity(address);
            })
            .catch(() => {
              // Silent trusted check failed or revoked — stay cleanly disconnected
            });
        }
      }
    } catch {
      // Ignore localStorage restrictions
    }

    return () => window.clearTimeout(timer);
  }, [fetchOnChainIdentity]);

  // Listen to wallet account changes & external disconnects
  useEffect(() => {
    const opt = activeOptionRef.current;
    if (!opt || status !== "connected") return;

    if (opt.injected?.on) {
      const onDisconnect = () => {
        activeOptionRef.current = undefined;
        setStatus("disconnected");
        setPublicKey(null);
        setWalletId(null);
        setWalletName(null);
        setBalanceSol(null);
        setRpcStatus("idle");
      };
      const onAccountChanged = (nextPk: unknown) => {
        const nextAddr = extractAddress(nextPk);
        if (nextAddr) {
          setPublicKey(nextAddr);
          void fetchOnChainIdentity(nextAddr);
        } else {
          onDisconnect();
        }
      };
      opt.injected.on("disconnect", onDisconnect);
      opt.injected.on("accountChanged", onAccountChanged);
      return () => {
        opt.injected?.removeListener?.("disconnect", onDisconnect);
        opt.injected?.removeListener?.("accountChanged", onAccountChanged);
        opt.injected?.off?.("disconnect", onDisconnect);
        opt.injected?.off?.("accountChanged", onAccountChanged);
      };
    }

    if (opt.standard?.features["standard:events"]) {
      const off = opt.standard.features["standard:events"].on("change", ({ accounts }) => {
        const nextAddr = extractAddress(accounts?.[0]?.address);
        if (nextAddr) {
          setPublicKey(nextAddr);
          void fetchOnChainIdentity(nextAddr);
        } else {
          activeOptionRef.current = undefined;
          setStatus("disconnected");
          setPublicKey(null);
          setWalletId(null);
          setWalletName(null);
          setBalanceSol(null);
        }
      });
      return off;
    }
  }, [status, fetchOnChainIdentity]);

  const openWalletModal = useCallback(() => {
    rescanWallets();
    setErrorCode(null);
    setErrorDetail(null);
    setModalOpen(true);
  }, [rescanWallets]);

  const closeWalletModal = useCallback(() => {
    setModalOpen(false);
  }, []);

  const connectWallet = useCallback(
    async (targetId: string): Promise<boolean> => {
      const latest = detectSolanaWallets();
      setWallets(latest);
      const opt = latest.find((w) => w.id === targetId);
      if (!opt || !opt.installed) {
        setStatus("error");
        setErrorCode("not_installed");
        setErrorDetail(t("wallet.missingExtensionDesc", { wallet: opt?.name ?? targetId }));
        return false;
      }

      setStatus("connecting");
      setErrorCode(null);
      setErrorDetail(null);

      try {
        const { address } = await connectDetectedWallet(opt);
        activeOptionRef.current = opt;
        setWalletId(opt.id);
        setWalletName(opt.name);
        setPublicKey(address);
        setStatus("connected");
        try {
          window.localStorage.setItem(WALLET_PREF_STORAGE_KEY, opt.id);
        } catch {
          // Ignore storage error
        }
        pushToast(
          t("wallet.connectedToast", {
            wallet: opt.name,
            address: shortenSolanaAddress(address),
          }),
          "success",
        );
        void fetchOnChainIdentity(address);
        return true;
      } catch (err) {
        const classified = classifyWalletError(err);
        setStatus("error");
        setErrorCode(classified.code);
        setErrorDetail(classified.detail);
        return false;
      }
    },
    [fetchOnChainIdentity, pushToast, t],
  );

  const disconnectWallet = useCallback(async () => {
    const opt = activeOptionRef.current;
    activeOptionRef.current = undefined;
    await disconnectDetectedWallet(opt);
    try {
      window.localStorage.removeItem(WALLET_PREF_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
    setStatus("disconnected");
    setWalletId(null);
    setWalletName(null);
    setPublicKey(null);
    setBalanceSol(null);
    setAccountOwner(null);
    setAccountExecutable(null);
    setSlot(null);
    setRpcStatus("idle");
    setRpcError(null);
    setErrorCode(null);
    setErrorDetail(null);
    pushToast(t("wallet.disconnectedToast"), "info");
  }, [pushToast, t]);

  const refreshAccountInfo = useCallback(async () => {
    if (!publicKey) return;
    await fetchOnChainIdentity(publicKey);
  }, [publicKey, fetchOnChainIdentity]);

  const verifyWallet = useCallback(async (): Promise<boolean> => {
    if (!publicKey || !walletId) return false;
    const option = wallets.find((w) => w.id === walletId);
    if (!option) {
      setVerificationStatus("error");
      setVerificationError(t("wallet.verifyNoWallet"));
      return false;
    }

    setVerificationStatus("signing");
    setVerificationError(null);

    try {
      const nonceRes = await fetch("/api/wallet/nonce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicKey }),
      });
      const nonceData = (await nonceRes.json()) as {
        nonce?: string;
        message?: string;
        error?: string;
      };
      if (!nonceRes.ok || !nonceData.nonce || !nonceData.message) {
        setVerificationStatus("error");
        setVerificationError(t("wallet.verifyNonceFailed"));
        return false;
      }

      const signatureBytes = await signMessageWithWallet(option, nonceData.message, publicKey);
      const signatureBase64 = btoa(String.fromCharCode(...signatureBytes));

      setVerificationStatus("verifying");
      const verifyRes = await fetch("/api/wallet/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicKey,
          nonce: nonceData.nonce,
          signature: signatureBase64,
        }),
      });
      const verifyData = (await verifyRes.json()) as {
        verified?: boolean;
        error?: string;
      };

      if (!verifyRes.ok || !verifyData.verified) {
        setVerificationStatus("error");
        setVerificationError(
          verifyData.error === "expired"
            ? t("wallet.verifyNonceExpired")
            : verifyData.error === "already_used"
              ? t("wallet.verifyNonceReused")
              : t("wallet.verifyFailed"),
        );
        return false;
      }

      setVerifiedAddress(publicKey);
      setVerificationStatus("verified");
      return true;
    } catch (err) {
      const { code } = classifyWalletError(err);
      setVerificationStatus("error");
      setVerificationError(
        code === "rejected" ? t("wallet.verifyRejected") : t("wallet.verifyFailed"),
      );
      return false;
    }
  }, [publicKey, walletId, wallets, t]);

  const value = useMemo<SolanaWalletContextValue>(
    () => ({
      status,
      walletId,
      walletName,
      publicKey,
      network,
      rpcEndpoint,
      balanceSol,
      accountOwner,
      accountExecutable,
      slot,
      rpcStatus,
      rpcError,
      errorCode,
      errorDetail,
      wallets,
      modalOpen,
      openWalletModal,
      closeWalletModal,
      rescanWallets,
      connectWallet,
      disconnectWallet,
      refreshAccountInfo,
      verificationStatus,
      verifiedAddress,
      verificationError,
      verifyWallet,
    }),
    [
      status,
      walletId,
      walletName,
      publicKey,
      network,
      rpcEndpoint,
      balanceSol,
      accountOwner,
      accountExecutable,
      slot,
      rpcStatus,
      rpcError,
      errorCode,
      errorDetail,
      wallets,
      modalOpen,
      openWalletModal,
      closeWalletModal,
      rescanWallets,
      connectWallet,
      disconnectWallet,
      refreshAccountInfo,
      verificationStatus,
      verifiedAddress,
      verificationError,
      verifyWallet,
    ],
  );

  return (
    <SolanaWalletContext.Provider value={value}>
      {children}
      <SolanaWalletModal />
    </SolanaWalletContext.Provider>
  );
}

export function useSolanaWallet(): SolanaWalletContextValue {
  const ctx = useContext(SolanaWalletContext);
  if (!ctx) {
    return {
      status: "disconnected",
      walletId: null,
      walletName: null,
      publicKey: null,
      network: "devnet",
      rpcEndpoint: "https://api.devnet.solana.com",
      balanceSol: null,
      accountOwner: null,
      accountExecutable: null,
      slot: null,
      rpcStatus: "idle",
      rpcError: null,
      errorCode: null,
      errorDetail: null,
      wallets: [],
      modalOpen: false,
      openWalletModal: () => {},
      closeWalletModal: () => {},
      rescanWallets: () => {},
      connectWallet: async () => false,
      disconnectWallet: async () => {},
      refreshAccountInfo: async () => {},
      verificationStatus: "unverified",
      verifiedAddress: null,
      verificationError: null,
      verifyWallet: async () => false,
    };
  }
  return ctx;
}

export function ConnectWalletButton({
  compact = false,
  fullWidth = false,
  className,
}: {
  compact?: boolean;
  fullWidth?: boolean;
  className?: string;
}) {
  const { status, publicKey, network, rpcStatus, openWalletModal } = useSolanaWallet();
  const { t } = useI18n();

  const isConnected = status === "connected" && Boolean(publicKey);
  const isConnecting = status === "connecting";

  if (compact) {
    return (
      <button
        type="button"
        onClick={openWalletModal}
        title={
          isConnected && publicKey
            ? `${shortenSolanaAddress(publicKey)} (${getSolanaShortClusterBadge(network)})`
            : t("wallet.connectButton")
        }
        aria-label={t("wallet.connectButton")}
        className={cn(
          "relative inline-flex size-8 cursor-pointer items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60",
          isConnected
            ? "border-success/45 bg-success/10 text-success hover:bg-success/20"
            : "border-border bg-card text-muted-foreground hover:border-input hover:bg-accent hover:text-foreground",
          className,
        )}
      >
        <Wallet className="size-3.5" />
        {isConnected && (
          <span className="absolute right-1 top-1 size-1.5 rounded-full bg-success" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={openWalletModal}
      disabled={isConnecting}
      className={cn(
        "inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-md border px-2.5 font-mono text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 disabled:opacity-60",
        isConnected
          ? "border-success/40 bg-success/10 text-foreground hover:border-success/60 hover:bg-success/15"
          : "border-brand/45 bg-brand/10 text-brand hover:bg-brand/20",
        fullWidth && "w-full justify-between px-3 py-2 h-9",
        className,
      )}
    >
      <span className="inline-flex items-center gap-1.5">
        {isConnected ? (
          <span
            className={cn(
              "size-2 rounded-full",
              rpcStatus === "error" ? "bg-warning" : "bg-success",
            )}
          />
        ) : (
          <Wallet className="size-3.5 shrink-0" />
        )}
        <span>
          {isConnecting
            ? t("wallet.connecting")
            : isConnected && publicKey
              ? shortenSolanaAddress(publicKey)
              : t("wallet.connectButton")}
        </span>
      </span>
      <span
        className={cn(
          "rounded-xs border px-1 py-0.2 font-mono text-[9px] uppercase",
          isConnected
            ? "border-border bg-card text-muted-foreground"
            : "border-brand/30 bg-brand/10 text-brand",
        )}
      >
        {getSolanaShortClusterBadge(network)}
      </span>
    </button>
  );
}

function SolanaWalletModal() {
  const {
    status,
    walletName,
    publicKey,
    network,
    rpcEndpoint,
    balanceSol,
    accountOwner,
    accountExecutable,
    slot,
    rpcStatus,
    rpcError,
    errorCode,
    errorDetail,
    wallets,
    modalOpen,
    closeWalletModal,
    rescanWallets,
    connectWallet,
    disconnectWallet,
    refreshAccountInfo,
    verificationStatus,
    verifiedAddress,
    verificationError,
    verifyWallet,
  } = useSolanaWallet();
  const { t } = useI18n();
  const { pushToast } = useToast();
  const [copied, setCopied] = useState(false);

  const isConnected = status === "connected" && Boolean(publicKey);
  const mobile = typeof window !== "undefined" && isMobileBrowser();

  let rpcHost = rpcEndpoint;
  try {
    rpcHost = new URL(rpcEndpoint).host;
  } catch {
    // Keep raw string
  }

  async function copyAddress() {
    if (!publicKey) return;
    try {
      await navigator.clipboard.writeText(publicKey);
      setCopied(true);
      pushToast(t("common.copied"), "success");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  }

  return (
    <Modal
      open={modalOpen}
      onClose={closeWalletModal}
      title={isConnected ? t("wallet.identityTitle") : t("wallet.modalTitle")}
      description={isConnected ? t("wallet.identitySubtitle") : t("wallet.modalSubtitle")}
      className="max-w-lg"
    >
      {isConnected && publicKey ? (
        <div className="space-y-4">
          {/* Status & Network Header Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-surface p-3">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-success" />
              <span className="text-xs font-semibold text-foreground">
                {t("wallet.statusConnected")}
              </span>
              {walletName && (
                <Badge variant="brand" className="text-[10px]">
                  {walletName}
                </Badge>
              )}
            </div>
            <Badge variant="outline" className="text-[10px]">
              {getSolanaNetworkLabel(network)}
            </Badge>
          </div>

          {/* Public Key Readout */}
          <div className="space-y-1.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("wallet.publicAddressLabel")}
            </p>
            <div className="flex items-center justify-between gap-2 rounded-sm border border-border bg-background p-2.5">
              <code className="break-all font-mono text-xs text-foreground">{publicKey}</code>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={copyAddress}
                  title={t("wallet.copyAddress")}
                  aria-label={t("wallet.copyAddress")}
                >
                  {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
                </Button>
                <Button
                  asChild
                  variant="ghost"
                  size="icon"
                  title={t("wallet.viewExplorer")}
                  aria-label={t("wallet.viewExplorer")}
                >
                  <a
                    href={getSolanaExplorerAddressUrl(publicKey, network)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="size-3.5" />
                  </a>
                </Button>
              </div>
            </div>
          </div>

          {/* Public On-Chain Wallet Telemetry */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t("wallet.onchainStateLabel")}
              </p>
              <button
                type="button"
                onClick={refreshAccountInfo}
                disabled={rpcStatus === "loading"}
                className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-brand hover:underline disabled:opacity-50"
              >
                <RefreshCw className={cn("size-3", rpcStatus === "loading" && "animate-spin")} />
                {t("wallet.refreshRpc")}
              </button>
            </div>

            {rpcStatus === "error" ? (
              <div className="rounded-sm border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
                <p className="font-medium">{t("wallet.rpcErrorTitle")}</p>
                <p className="mt-0.5 text-[11px] opacity-90">{rpcError ?? t("wallet.rpcErrorDesc")}</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-3">
                <div className="rounded-sm border border-border bg-card-elevated p-2.5">
                  <span className="block text-[10px] uppercase text-muted-foreground">
                    {t("wallet.balanceLabel")}
                  </span>
                  <span className="mt-1 block text-sm font-semibold tabular-nums text-foreground">
                    {rpcStatus === "loading" && balanceSol === null
                      ? "…"
                      : balanceSol !== null
                        ? `${balanceSol.toFixed(4)} SOL`
                        : "—"}
                  </span>
                </div>
                <div className="rounded-sm border border-border bg-card-elevated p-2.5">
                  <span className="block text-[10px] uppercase text-muted-foreground">
                    {t("wallet.networkHostLabel")}
                  </span>
                  <span className="mt-1 block truncate text-xs text-foreground">{rpcHost}</span>
                </div>
                <div className="col-span-2 rounded-sm border border-border bg-card-elevated p-2.5 sm:col-span-1">
                  <span className="block text-[10px] uppercase text-muted-foreground">
                    {t("wallet.slotLabel")}
                  </span>
                  <span className="mt-1 block text-xs tabular-nums text-foreground">
                    {slot !== null ? `#${slot.toLocaleString()}` : "—"}
                  </span>
                </div>
              </div>
            )}

            {accountOwner && (
              <p className="truncate font-mono text-[11px] text-muted-foreground">
                {t("wallet.ownerProgramLabel")}: {shortenSolanaAddress(accountOwner, 6)} ·{" "}
                {accountExecutable ? "Executable" : "System Account"}
              </p>
            )}
          </div>

          {network !== "devnet" && (
            <div className="flex items-start gap-2.5 rounded-sm border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <p>{t("wallet.wrongNetworkWarning")}</p>
            </div>
          )}

          {/* Wallet Ownership Verification */}
          <div className="space-y-2 rounded-sm border border-border bg-card-elevated p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  {t("wallet.verificationLabel")}
                </span>
                <Badge
                  variant={
                    verificationStatus === "verified" && verifiedAddress === publicKey
                      ? "success"
                      : "default"
                  }
                >
                  {verificationStatus === "verified" && verifiedAddress === publicKey
                    ? t("wallet.verifiedBadge")
                    : t("wallet.notVerifiedBadge")}
                </Badge>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={verifyWallet}
                disabled={
                  verificationStatus === "signing" || verificationStatus === "verifying"
                }
              >
                {verificationStatus === "signing"
                  ? t("wallet.signingMessage")
                  : verificationStatus === "verifying"
                    ? t("wallet.verifyingSignature")
                    : t("wallet.verifyButton")}
              </Button>
            </div>
            {verificationError && (
              <p className="font-mono text-[11px] text-warning">{verificationError}</p>
            )}
          </div>

          {/* Security Guarantee */}
          <div className="flex items-start gap-2.5 rounded-sm border border-border bg-surface/60 p-3 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
            <p>{t("wallet.securityNotice")}</p>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
            <Button type="button" variant="danger" size="sm" onClick={disconnectWallet}>
              <LogOut /> {t("wallet.disconnectButton")}
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={closeWalletModal}>
              {t("common.close")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-sm border border-border bg-surface px-3 py-2 text-xs">
            <span className="text-muted-foreground">{t("wallet.targetNetworkLabel")}</span>
            <Badge variant="brand">{getSolanaNetworkLabel(network)}</Badge>
          </div>

          {errorCode && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-sm border border-warning/40 bg-warning/10 p-3 text-xs text-warning"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <div className="space-y-0.5">
                <p className="font-semibold">
                  {errorCode === "rejected"
                    ? t("wallet.rejectedTitle")
                    : errorCode === "not_installed"
                      ? t("wallet.missingTitle")
                      : t("wallet.failedTitle")}
                </p>
                <p className="text-[11px] opacity-90">
                  {errorCode === "rejected"
                    ? t("wallet.rejectedDesc")
                    : errorDetail ?? t("wallet.failedDesc")}
                </p>
              </div>
            </div>
          )}

          {/* Wallet Options List */}
          <div className="space-y-2">
            {wallets.map((w) => {
              const deepLink =
                mobile && !w.installed && typeof window !== "undefined"
                  ? w.mobileBrowseUrl(window.location.href, window.location.origin)
                  : null;

              return (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-border bg-card-elevated/60 p-3 transition-colors hover:border-input"
                >
                  <div className="flex items-center gap-3">
                    <WalletBrandGlyph kind={w.kind} iconUrl={w.iconUrl} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{w.name}</span>
                        <Badge
                          variant={w.installed ? "success" : "outline"}
                          className="text-[10px]"
                        >
                          {w.installed ? t("wallet.detectedBadge") : t("wallet.notDetectedBadge")}
                        </Badge>
                      </div>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {w.kind === "standard"
                          ? "Solana Wallet Standard"
                          : "Solana Adapter · Devnet / Mainnet"}
                      </p>
                    </div>
                  </div>

                  {w.installed ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={status === "connecting"}
                      onClick={() => void connectWallet(w.id)}
                    >
                      {status === "connecting" ? t("wallet.connecting") : t("wallet.connectAction")}
                    </Button>
                  ) : deepLink ? (
                    <Button asChild variant="secondary" size="sm">
                      <a href={deepLink}>
                        <Smartphone className="size-3.5" /> {t("wallet.openMobileApp")}
                      </a>
                    </Button>
                  ) : (
                    <Button asChild variant="outline" size="sm">
                      <a href={w.installUrl} target="_blank" rel="noopener noreferrer">
                        {t("wallet.installAction")} <ExternalLink className="size-3" />
                      </a>
                    </Button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{t("wallet.optionalHint")}</span>
            <button
              type="button"
              onClick={rescanWallets}
              className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-brand hover:underline"
            >
              <RefreshCw className="size-3" /> {t("wallet.rescanButton")}
            </button>
          </div>

          <div className="flex items-start gap-2.5 rounded-sm border border-border bg-surface/60 p-3 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" />
            <p>{t("wallet.securityNotice")}</p>
          </div>
        </div>
      )}
    </Modal>
  );
}
