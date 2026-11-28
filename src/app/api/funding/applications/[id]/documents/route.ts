import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { newId, readLocalDb, saveLocalUpload, writeLocalDb } from "@/lib/store/local-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { DocumentType } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

const ALLOWED_DOC_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const MAX_DOC_BYTES = 10 * 1024 * 1024;

export async function POST(request: Request, ctx: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const { id: appId } = await ctx.params;
  const contentType = request.headers.get("content-type") ?? "";

  // Case 1: External document link (JSON)
  if (contentType.includes("application/json")) {
    const body = (await request.json().catch(() => ({}))) as {
      fileName?: string;
      externalUrl?: string;
      docType?: DocumentType;
    };
    const fileName = (body.fileName ?? "").trim();
    const externalUrl = (body.externalUrl ?? "").trim();
    const docType: DocumentType = body.docType ?? "pitch_deck";
    if (!fileName || !/^https?:\/\//.test(externalUrl)) {
      return NextResponse.json({ error: "Provide a document title and valid http(s) URL." }, { status: 400 });
    }

    if (isSupabaseConfigured()) {
      const sb = await createClient();
      if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });
      const { data, error } = await sb
        .from("funding_application_documents")
        .insert({
          application_id: appId,
          uploaded_by: user.id,
          file_name: fileName,
          external_url: externalUrl,
          doc_type: docType,
        })
        .select("*")
        .single();
      if (error || !data) {
        return NextResponse.json({ error: error?.message ?? "Unauthorized" }, { status: 403 });
      }
      return NextResponse.json({ ok: true, id: data.id });
    }

    const db = readLocalDb();
    const app = db.fundingApplications.find((a) => a.id === appId);
    if (!app || app.applicantUserId !== user.id) {
      return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
    }
    const doc = {
      id: newId(),
      applicationId: appId,
      uploadedBy: user.id,
      fileName,
      externalUrl,
      docType,
      createdAt: new Date().toISOString(),
    };
    app.documents.push(doc);
    writeLocalDb(db);
    return NextResponse.json({ ok: true, document: doc });
  }

  // Case 2: Multipart private file upload
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const docType = ((form?.get("docType") as string | null) ?? "pitch_deck") as DocumentType;

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing document file" }, { status: 400 });
  }
  if (!ALLOWED_DOC_MIMES.has(file.type)) {
    return NextResponse.json({ error: "Unsupported file format (use PDF, PPTX, DOCX, PNG, JPG)." }, { status: 400 });
  }
  if (file.size > MAX_DOC_BYTES) {
    return NextResponse.json({ error: "Document must be 10 MB or smaller." }, { status: 400 });
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  const innerPath = `${appId}/${Date.now()}-${safeName}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });

    const { error: upErr } = await sb.storage
      .from("funding-documents")
      .upload(innerPath, bytes, { contentType: file.type, upsert: false });
    if (upErr) return NextResponse.json({ error: upErr.message }, { status: 403 });

    const { data, error } = await sb
      .from("funding_application_documents")
      .insert({
        application_id: appId,
        uploaded_by: user.id,
        file_name: file.name.slice(0, 200),
        storage_path: `/api/uploads/funding-documents/${innerPath}`,
        doc_type: docType,
        mime_type: file.type,
        size_bytes: file.size,
      })
      .select("*")
      .single();
    if (error || !data) {
      return NextResponse.json({ error: error?.message ?? "Failed to record document" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, id: data.id });
  }

  const db = readLocalDb();
  const app = db.fundingApplications.find((a) => a.id === appId);
  if (!app || app.applicantUserId !== user.id) {
    return NextResponse.json({ errorCode: "unauthorized" }, { status: 403 });
  }
  const stored = saveLocalUpload("funding-documents", innerPath, bytes);
  const doc = {
    id: newId(),
    applicationId: appId,
    uploadedBy: user.id,
    fileName: file.name.slice(0, 200),
    storagePath: `/api/uploads/${stored}`,
    docType,
    mimeType: file.type,
    sizeBytes: file.size,
    createdAt: new Date().toISOString(),
  };
  app.documents.push(doc);
  writeLocalDb(db);
  return NextResponse.json({ ok: true, document: doc });
}
