import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { Keypair } from "@solana/web3.js";
import {
  createVerificationNonce,
  consumeVerificationNonce,
  verifySolanaSignature,
} from "../src/lib/solana/verify.ts";
import {
  getSolanaNetwork,
  getSolanaRpcEndpoint,
  isValidSolanaAddress,
} from "../src/lib/solana/config.ts";

test("Solana config defaults to Devnet and api.devnet.solana.com", () => {
  assert.equal(getSolanaNetwork(), "devnet");
  assert.equal(getSolanaRpcEndpoint("devnet"), "https://api.devnet.solana.com");
});

test("Solana address validation accepts valid Devnet public keys and rejects invalid ones", () => {
  const kp = Keypair.generate();
  assert.equal(isValidSolanaAddress(kp.publicKey.toBase58()), true);
  assert.equal(isValidSolanaAddress("not-a-valid-address"), false);
});

test("Ed25519 message signing & server-side verification succeeds with valid keypair fixture", () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const spkiDer = publicKey.export({ format: "der", type: "spki" });
  const rawPubKey = spkiDer.subarray(spkiDer.length - 32);
  const kp = new Keypair({ publicKey: rawPubKey, secretKey: new Uint8Array(64) });
  const address = kp.publicKey.toBase58();

  const record = createVerificationNonce(address);
  assert.ok(record.nonce.length >= 32);
  assert.ok(record.message.includes(address));
  assert.ok(record.message.includes("Solana Devnet"));

  const signature = crypto.sign(null, Buffer.from(record.message, "utf8"), privateKey);
  const consumed = consumeVerificationNonce(record.nonce, address);
  assert.equal(consumed.ok, true);

  const verified = verifySolanaSignature(address, record.message, new Uint8Array(signature));
  assert.equal(verified, true);

  // Replay protection: same nonce cannot be reused
  const reused = consumeVerificationNonce(record.nonce, address);
  assert.equal(reused.ok, false);
  if (!reused.ok) {
    assert.equal(reused.reason, "already_used");
  }
});

test("Expired nonce and invalid signature are rejected", () => {
  const kp = Keypair.generate();
  const address = kp.publicKey.toBase58();

  const expiredRecord = createVerificationNonce(address, -1000);
  const expiredResult = consumeVerificationNonce(expiredRecord.nonce, address);
  assert.equal(expiredResult.ok, false);
  if (!expiredResult.ok) {
    assert.equal(expiredResult.reason, "expired");
  }

  const fakeSig = new Uint8Array(64).fill(1);
  assert.equal(verifySolanaSignature(address, "tampered message", fakeSig), false);
});
