import crypto from "node:crypto";
import { PublicKey } from "@solana/web3.js";

export const NONCE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export interface NonceRecord {
  nonce: string;
  publicKey: string;
  message: string;
  expiresAt: number;
  used: boolean;
}

// In-memory single-use nonce store (process-scoped)
const nonceStore = new Map<string, NonceRecord>();

function pruneExpiredNonces(now = Date.now()) {
  for (const [key, record] of nonceStore.entries()) {
    if (record.expiresAt <= now || record.used) {
      nonceStore.delete(key);
    }
  }
}

export function buildVerificationMessage(publicKey: string, nonce: string, issuedAt: string): string {
  return [
    "BuilderGraph Wallet Ownership Verification",
    "",
    `Wallet: ${publicKey}`,
    `Network: Solana Devnet`,
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
    "",
    "Sign this message to prove ownership of your wallet. No SOL will be transferred.",
  ].join("\n");
}

export function createVerificationNonce(publicKey: string, ttlMs = NONCE_TTL_MS): NonceRecord {
  pruneExpiredNonces();
  const nonce = crypto.randomBytes(24).toString("hex");
  const issuedAt = new Date().toISOString();
  const expiresAt = Date.now() + ttlMs;
  const message = buildVerificationMessage(publicKey, nonce, issuedAt);

  const record: NonceRecord = {
    nonce,
    publicKey,
    message,
    expiresAt,
    used: false,
  };
  nonceStore.set(nonce, record);
  return record;
}

export type NonceConsumeResult =
  | { ok: true; record: NonceRecord }
  | { ok: false; reason: "not_found" | "expired" | "already_used" | "public_key_mismatch" };

export function consumeVerificationNonce(
  nonce: string,
  publicKey: string,
  now = Date.now(),
): NonceConsumeResult {
  const record = nonceStore.get(nonce);
  if (!record) {
    return { ok: false, reason: "not_found" };
  }
  if (record.used) {
    return { ok: false, reason: "already_used" };
  }
  if (record.expiresAt <= now) {
    nonceStore.delete(nonce);
    return { ok: false, reason: "expired" };
  }
  if (record.publicKey !== publicKey) {
    return { ok: false, reason: "public_key_mismatch" };
  }

  // Mark used immediately to prevent replay attacks
  record.used = true;
  return { ok: true, record };
}

/**
 * Verifies an Ed25519 signature produced by a Solana wallet against a UTF-8 message.
 * Uses Node.js built-in crypto with SPKI DER wrapping for Ed25519 raw 32-byte public keys.
 */
export function verifySolanaSignature(
  publicKeyBase58: string,
  message: string,
  signatureBytes: Uint8Array,
): boolean {
  try {
    const pk = new PublicKey(publicKeyBase58);
    const rawKey = pk.toBytes();
    if (rawKey.length !== 32 || signatureBytes.length !== 64) {
      return false;
    }

    // ASN.1 SPKI prefix for Ed25519: 30 2a 30 05 06 03 2b 65 70 03 21 00
    const spkiPrefix = Buffer.from("302a300506032b6570032100", "hex");
    const spkiDer = Buffer.concat([spkiPrefix, Buffer.from(rawKey)]);
    const keyObject = crypto.createPublicKey({
      key: spkiDer,
      format: "der",
      type: "spki",
    });

    return crypto.verify(null, Buffer.from(message, "utf8"), keyObject, Buffer.from(signatureBytes));
  } catch {
    return false;
  }
}
