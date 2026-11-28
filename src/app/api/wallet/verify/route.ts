import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isValidSolanaAddress } from "@/lib/solana/config";
import { consumeVerificationNonce, verifySolanaSignature } from "@/lib/solana/verify";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

function decodeSignature(input: unknown): Uint8Array | null {
  if (typeof input === "string") {
    try {
      const buf = Buffer.from(input, "base64");
      return buf.length === 64 ? new Uint8Array(buf) : null;
    } catch {
      return null;
    }
  }
  if (Array.isArray(input) && input.length === 64) {
    return new Uint8Array(input.map((n) => Number(n)));
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      publicKey?: string;
      nonce?: string;
      signature?: unknown;
    };

    const publicKey = (body.publicKey ?? "").trim();
    const nonce = (body.nonce ?? "").trim();
    const signatureBytes = decodeSignature(body.signature);

    if (!isValidSolanaAddress(publicKey)) {
      return NextResponse.json(
        { verified: false, error: "invalid_public_key" },
        { status: 400 },
      );
    }
    if (!nonce || !signatureBytes) {
      return NextResponse.json(
        { verified: false, error: "invalid_payload" },
        { status: 400 },
      );
    }

    const consumed = consumeVerificationNonce(nonce, publicKey);
    if (!consumed.ok) {
      return NextResponse.json(
        { verified: false, error: consumed.reason },
        { status: 400 },
      );
    }

    const valid = verifySolanaSignature(publicKey, consumed.record.message, signatureBytes);
    if (!valid) {
      return NextResponse.json(
        { verified: false, error: "invalid_signature" },
        { status: 401 },
      );
    }

    // Associate verified wallet with signed-in BuilderGraph profile if available
    const user = await getCurrentUser();
    if (user && isSupabaseConfigured()) {
      const supabase = await createClient();
      if (supabase) {
        await supabase
          .from("profiles")
          .update({ solana_wallet: publicKey })
          .eq("id", user.id);
      }
    }

    return NextResponse.json({
      verified: true,
      publicKey,
      verifiedAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { verified: false, error: "verification_failed" },
      { status: 500 },
    );
  }
}
