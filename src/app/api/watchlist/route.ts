import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const itemSchema = z.object({
  targetType: z.enum(["project", "developer", "ecosystem", "hackathon", "funding"]),
  targetId: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(160),
  subtitle: z.string().trim().max(200).optional(),
  href: z.string().trim().min(1).max(240),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ items: [], signedIn: false });

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ items: [], signedIn: true });
    const { data } = await sb
      .from("watchlist_items")
      .select("id, target_type, target_id, title, subtitle, href, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    return NextResponse.json({
      signedIn: true,
      items: (data ?? []).map((r) => ({
        id: r.id,
        targetType: r.target_type,
        targetId: r.target_id,
        title: r.title,
        subtitle: r.subtitle ?? undefined,
        href: r.href,
        createdAt: r.created_at,
      })),
    });
  }

  return NextResponse.json({ items: [], signedIn: true });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = itemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid watchlist item" }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (sb) {
      await sb.from("watchlist_items").upsert(
        {
          user_id: user.id,
          target_type: parsed.data.targetType,
          target_id: parsed.data.targetId,
          title: parsed.data.title,
          subtitle: parsed.data.subtitle ?? null,
          href: parsed.data.href,
        },
        { onConflict: "user_id,target_type,target_id" },
      );
    }
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const targetType = searchParams.get("targetType") ?? "";
  const targetId = searchParams.get("targetId") ?? "";

  if (isSupabaseConfigured() && targetType && targetId) {
    const sb = await createClient();
    if (sb) {
      await sb
        .from("watchlist_items")
        .delete()
        .eq("user_id", user.id)
        .eq("target_type", targetType)
        .eq("target_id", targetId);
    }
  }

  return NextResponse.json({ ok: true });
}
