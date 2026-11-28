import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getFundingApplicationForViewer } from "@/lib/data";
import { readLocalUpload } from "@/lib/store/local-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  pdf: "application/pdf",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export async function GET(
  _request: Request,
  ctx: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await ctx.params;
  if (!segments || segments.length < 2) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const bucket = segments[0];
  if (bucket !== "avatars" && bucket !== "funding-documents") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Private bucket authorization check!
  if (bucket === "funding-documents") {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const appId = segments[1]!;
    const allowedApp = await getFundingApplicationForViewer(appId, user);
    if (!allowedApp) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    if (isSupabaseConfigured()) {
      const sb = await createClient();
      if (!sb) return NextResponse.json({ error: "Server error" }, { status: 500 });
      const innerPath = segments.slice(1).join("/");
      const { data, error } = await sb.storage
        .from("funding-documents")
        .createSignedUrl(innerPath, 120);
      if (error || !data?.signedUrl) {
        return NextResponse.json({ error: "Document not found" }, { status: 404 });
      }
      return NextResponse.redirect(data.signedUrl);
    }
  }

  const storagePath = segments.join("/");
  const bytes = readLocalUpload(storagePath);
  if (!bytes) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
  const ext = storagePath.split(".").pop()?.toLowerCase() ?? "";
  const contentType = MIME_BY_EXT[ext] ?? "application/octet-stream";

  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": bucket === "avatars" ? "public, max-age=86400" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
