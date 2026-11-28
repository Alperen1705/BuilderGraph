import { NextResponse } from "next/server";
import { isValidSolanaAddress } from "@/lib/solana/config";
import { createVerificationNonce } from "@/lib/solana/verify";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { publicKey?: string };
    const publicKey = (body.publicKey ?? "").trim();

    if (!isValidSolanaAddress(publicKey)) {
      return NextResponse.json(
        { error: "invalid_public_key", message: "Invalid Solana public key." },
        { status: 400 },
      );
    }

    const record = createVerificationNonce(publicKey);
    return NextResponse.json({
      nonce: record.nonce,
      message: record.message,
      expiresAt: record.expiresAt,
    });
  } catch {
    return NextResponse.json(
      { error: "nonce_generation_failed", message: "Failed to generate verification nonce." },
      { status: 500 },
    );
  }
}
