/**
 * Future Module Architecture — BuilderGraph On-Chain Funding (Solana / SPL USDC)
 *
 * Per product & security requirements (Section 15.F):
 * - MVP v1 intentionally executes ZERO real token transfers or smart-contract calls.
 * - This typed adapter defines the clean extension boundary for Phase 2 (after independent
 *   smart-contract security audit): Solana wallet adapter connection, SPL USDC milestone
 *   escrow vaults, grant tranche disbursement, and on-chain signature verification.
 */

export type SupportedSettlementNetwork = "solana-mainnet" | "solana-devnet";

export interface OnChainVaultConfig {
  network: SupportedSettlementNetwork;
  tokenMint: string; // e.g. EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v (Mainnet USDC)
  escrowProgramId: string | null;
  vaultAddress: string | null;
}

export interface MilestoneSettlementIntent {
  milestoneId: string;
  recipientWallet: string;
  amountAtomic: bigint;
  tokenMint: string;
  network: SupportedSettlementNetwork;
}

export interface OnChainVerificationResult {
  verified: boolean;
  signature: string;
  slot?: number;
  confirmedAt?: string;
  reason?: string;
}

export interface OnChainFundingAdapter {
  readonly enabled: boolean;
  readonly statusReason: string;
  prepareMilestoneDisbursement(intent: MilestoneSettlementIntent): Promise<{ supported: false; reason: string }>;
  verifyTransactionSignature(
    network: SupportedSettlementNetwork,
    signature: string,
  ): Promise<OnChainVerificationResult>;
}

export const solanaFundingAdapterV1: OnChainFundingAdapter = {
  enabled: false,
  statusReason: "DISABLED_PENDING_AUDIT_MVP_V1",
  async prepareMilestoneDisbursement() {
    return {
      supported: false,
      reason:
        "On-chain USDC disbursement is disabled in MVP v1 and requires an audited Solana escrow program.",
    };
  },
  async verifyTransactionSignature(_network, signature) {
    return {
      verified: false,
      signature,
      reason: "On-chain RPC transaction verification will be activated with the Phase 2 Solana Funding module.",
    };
  },
};
