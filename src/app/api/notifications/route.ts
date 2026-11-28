import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { getProjects, getDevelopers, getFundingOpportunities, getHackathons } from "@/lib/data";

export type NotificationCategory = "project" | "developer" | "funding" | "hackathon";

export interface NotificationItem {
  id: string;
  eventKey: string;
  category: NotificationCategory;
  title: string;
  subtitle: string;
  href: string;
  createdAt: string;
  isRead: boolean;
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    const [{ projects }, { developers }, { opportunities: funding }, { hackathons }] =
      await Promise.all([
        getProjects(),
        getDevelopers(),
        getFundingOpportunities(),
        getHackathons(),
      ]);

    const feed: NotificationItem[] = [
      ...projects.slice(0, 3).map((p) => ({
        id: `project:${p.slug}`,
        eventKey: `project:${p.slug}`,
        category: "project" as const,
        title: p.name,
        subtitle: `${p.ecosystem} · ${p.stage ?? "active"}`,
        href: `/projects/${p.slug}`,
        createdAt: new Date().toISOString(),
        isRead: false,
      })),
      ...developers.slice(0, 3).map((d) => ({
        id: `developer:${d.username}`,
        eventKey: `developer:${d.username}`,
        category: "developer" as const,
        title: d.name || `@${d.username}`,
        subtitle: `${d.ecosystems[0] ?? "Builder"} · ${d.location ?? "Web3"}`,
        href: `/developers/${d.username}`,
        createdAt: d.lastActiveAt ?? new Date().toISOString(),
        isRead: false,
      })),
      ...funding.slice(0, 3).map((f) => ({
        id: `funding:${f.slug}`,
        eventKey: `funding:${f.slug}`,
        category: "funding" as const,
        title: f.title,
        subtitle: `${f.providerName} · ${f.currency}`,
        href: `/funding/${f.slug}`,
        createdAt: f.deadline ?? new Date().toISOString(),
        isRead: false,
      })),
      ...hackathons.slice(0, 3).map((h) => ({
        id: `hackathon:${h.slug}`,
        eventKey: `hackathon:${h.slug}`,
        category: "hackathon" as const,
        title: h.name,
        subtitle: `${h.ecosystem} · ${h.organizer}`,
        href: `/hackathons/${h.slug}`,
        createdAt: h.endDate ?? new Date().toISOString(),
        isRead: false,
      })),
    ];

    const deduped = Array.from(new Map(feed.map((item) => [item.eventKey, item])).values());

    if (user && isSupabaseConfigured()) {
      const supabase = await createClient();
      if (supabase) {
        const { data: readRows } = await supabase
          .from("notifications")
          .select("event_key, is_read")
          .eq("user_id", user.id);

        const readMap = new Map<string, boolean>();
        for (const row of readRows ?? []) {
          readMap.set(row.event_key, Boolean(row.is_read));
        }

        const merged = deduped.map((item) => ({
          ...item,
          isRead: readMap.get(item.eventKey) ?? false,
        }));

        return NextResponse.json({
          items: merged,
          source: "supabase",
        });
      }
    }

    return NextResponse.json({
      items: deduped,
      source: "guest",
    });
  } catch (error) {
    console.error("GET /api/notifications error:", error);
    return NextResponse.json({ items: [], source: "error" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      eventKeys?: string[];
      markAll?: boolean;
      isRead?: boolean;
    };

    const user = await getCurrentUser();
    if (!user || !isSupabaseConfigured()) {
      return NextResponse.json({ ok: true, mode: "guest" });
    }

    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json({ ok: true, mode: "guest" });
    }

    const isRead = body.isRead ?? true;

    if (Array.isArray(body.eventKeys) && body.eventKeys.length > 0) {
      const rows = body.eventKeys.map((eventKey) => ({
        user_id: user.id,
        event_key: eventKey,
        category: eventKey.split(":")[0] || "project",
        title: eventKey,
        is_read: isRead,
      }));
      await supabase.from("notifications").upsert(rows, { onConflict: "user_id,event_key" });
    }

    return NextResponse.json({ ok: true, mode: "supabase" });
  } catch (error) {
    console.error("PATCH /api/notifications error:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
