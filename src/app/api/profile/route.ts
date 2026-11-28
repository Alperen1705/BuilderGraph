import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { isValidSolanaAddress } from "@/lib/solana/config";
import { readLocalDb, writeLocalDb } from "@/lib/store/local-store";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,38}$/),
  bio: z.string().trim().max(500).default(""),
  avatarUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => v === "" || v.startsWith("/api/uploads/") || /^https?:\/\//.test(v),
      "Invalid avatar URL",
    )
    .optional(),
  location: z.string().trim().max(80).default(""),
  walletAddress: z
    .string()
    .trim()
    .max(64)
    .refine((v) => v === "" || isValidSolanaAddress(v), "Invalid Solana public address")
    .optional(),
  showLocation: z.boolean().default(false),
  isPublic: z.boolean().default(true),
  ecosystems: z.array(z.string().trim().min(1)).max(10).default([]),
  declaredSkills: z.array(z.string().trim().min(1).max(40)).max(25).default([]),
  role: z.enum(["developer", "project_owner", "funding_provider"]).optional(),
});

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile data" },
      { status: 400 },
    );
  }
  const input = parsed.data;
  const uniqueSkills = [...new Set(input.declaredSkills.map((s) => s.trim()).filter(Boolean))];
  const uniqueEco = [...new Set(input.ecosystems)];

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });

    const { data: conflict } = await sb
      .from("developer_profiles")
      .select("user_id")
      .eq("username", input.username)
      .neq("user_id", user.id)
      .maybeSingle();
    if (conflict) {
      return NextResponse.json({ errorCode: "usernameTaken" }, { status: 409 });
    }

    if (input.role && user.role !== "admin") {
      await sb.rpc("set_own_account_role", { next_role: input.role });
    }

    await sb
      .from("users")
      .update({
        display_name: input.displayName,
        avatar_url: input.avatarUrl ? input.avatarUrl : null,
      })
      .eq("id", user.id);

    const { data: prof, error: profErr } = await sb
      .from("developer_profiles")
      .upsert(
        {
          user_id: user.id,
          username: input.username,
          display_name: input.displayName,
          bio: input.bio,
          avatar_url: input.avatarUrl ? input.avatarUrl : null,
          location: input.location || null,
          show_location: input.showLocation,
          is_public: input.isPublic,
        },
        { onConflict: "user_id" },
      )
      .select("id")
      .single();

    if (profErr || !prof) {
      return NextResponse.json(
        { error: profErr?.message ?? "Failed to update profile" },
        { status: 400 },
      );
    }

    const devId = prof.id as string;

    // Replace self-declared skills only (inferred skills remain untouched)
    await sb
      .from("developer_skills")
      .delete()
      .eq("developer_id", devId)
      .eq("source", "self_declared");
    if (uniqueSkills.length > 0) {
      await sb.from("developer_skills").insert(
        uniqueSkills.map((skill) => ({
          developer_id: devId,
          skill,
          source: "self_declared",
        })),
      );
    }

    // Replace developer_ecosystems
    const { data: ecoRows } = await sb
      .from("ecosystems")
      .select("id, slug")
      .in("slug", uniqueEco.length > 0 ? uniqueEco : ["__none__"]);
    await sb.from("developer_ecosystems").delete().eq("developer_id", devId);
    if (ecoRows && ecoRows.length > 0) {
      await sb.from("developer_ecosystems").insert(
        ecoRows.map((e) => ({
          developer_id: devId,
          ecosystem_id: e.id as string,
        })),
      );
    }

    return NextResponse.json({ ok: true, username: input.username });
  }

  // Local persistent store
  const db = readLocalDb();
  const handleTaken =
    db.users.some((u) => u.id !== user.id && u.username.toLowerCase() === input.username) ||
    db.developers.some((d) => d.userId !== user.id && d.username.toLowerCase() === input.username);
  if (handleTaken) {
    return NextResponse.json({ errorCode: "usernameTaken" }, { status: 409 });
  }

  const userRec = db.users.find((u) => u.id === user.id);
  if (!userRec) return NextResponse.json({ errorCode: "authRequired" }, { status: 401 });

  const oldUsername = userRec.username;
  userRec.displayName = input.displayName;
  userRec.username = input.username;
  if (input.avatarUrl !== undefined) userRec.avatarUrl = input.avatarUrl || null;
  if (input.role && userRec.role !== "admin") userRec.role = input.role;
  userRec.updatedAt = new Date().toISOString();

  let dev = db.developers.find((d) => d.userId === user.id);
  if (!dev) {
    dev = {
      id: crypto.randomUUID(),
      userId: user.id,
      username: input.username,
      githubUsername: userRec.githubUsername,
      name: input.displayName,
      avatarUrl: userRec.avatarUrl,
      bio: input.bio,
      githubUrl: userRec.githubUsername ? `https://github.com/${userRec.githubUsername}` : "",
      ecosystems: uniqueEco,
      declaredSkills: uniqueSkills,
      inferredSkills: [],
      languages: [],
      repositories: [],
      contributions: [],
      location: input.location || undefined,
      walletAddress: input.walletAddress ? input.walletAddress : null,
      showLocation: input.showLocation,
      isPublic: input.isPublic,
      lastActiveAt: new Date().toISOString(),
      githubSyncedAt: null,
      followers: 0,
      publicRepos: 0,
      source: "local",
    };
    db.developers.push(dev);
  } else {
    dev.username = input.username;
    dev.name = input.displayName;
    if (input.avatarUrl !== undefined) dev.avatarUrl = input.avatarUrl || null;
    dev.bio = input.bio;
    dev.location = input.location || undefined;
    if (input.walletAddress !== undefined) {
      dev.walletAddress = input.walletAddress ? input.walletAddress : null;
    }
    dev.showLocation = input.showLocation;
    dev.isPublic = input.isPublic;
    dev.ecosystems = uniqueEco;
    dev.declaredSkills = uniqueSkills;
  }

  // Keep contributor username references in sync if handle changed
  if (oldUsername !== input.username) {
    for (const p of db.projects) {
      p.contributors = p.contributors.map((c) => (c === oldUsername ? input.username : c));
    }
  }

  writeLocalDb(db);
  return NextResponse.json({ ok: true, username: input.username });
}
