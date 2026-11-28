import { NextResponse } from "next/server";
import { z } from "zod";
import { LOCAL_SESSION_COOKIE } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import {
  hashPassword,
  newId,
  readLocalDb,
  signLocalSession,
  toAuthUser,
  writeLocalDb,
} from "@/lib/store/local-store";

const registerSchema = z.object({
  email: z.string().trim().email("invalidEmail"),
  password: z.string().min(8, "weakPassword").max(128),
  displayName: z.string().trim().min(2).max(80),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,38}$/, "invalidUsername"),
  role: z.enum(["developer", "project_owner", "funding_provider"]).default("developer"),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const code = parsed.error.issues[0]?.message ?? "invalidEmail";
    return NextResponse.json({ errorCode: code }, { status: 400 });
  }
  const { email, password, displayName, username, role } = parsed.data;

  if (isSupabaseConfigured()) {
    const sb = await createClient();
    if (!sb) return NextResponse.json({ errorCode: "errorDescription" }, { status: 500 });

    const { data: existingHandle } = await sb
      .from("developer_profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();
    if (existingHandle) {
      return NextResponse.json({ errorCode: "usernameTaken" }, { status: 409 });
    }

    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: displayName, user_name: username, role },
      },
    });
    if (error) {
      const code = error.message.toLowerCase().includes("already") ? "emailAlreadyUsed" : "errorDescription";
      return NextResponse.json({ errorCode: code, message: error.message }, { status: 400 });
    }

    if (data.user && data.session) {
      if (role !== "developer") {
        await sb.rpc("set_own_account_role", { next_role: role });
      }
      await sb
        .from("developer_profiles")
        .upsert(
          {
            user_id: data.user.id,
            username,
            display_name: displayName,
            is_public: true,
          },
          { onConflict: "user_id" },
        );
      return NextResponse.json({ ok: true, needsEmailConfirm: false });
    }
    return NextResponse.json({ ok: true, needsEmailConfirm: true });
  }

  // Local persistent workspace store
  const db = readLocalDb();
  if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    return NextResponse.json({ errorCode: "emailAlreadyUsed" }, { status: 409 });
  }
  if (
    db.users.some((u) => u.username.toLowerCase() === username) ||
    db.developers.some((d) => d.username.toLowerCase() === username)
  ) {
    return NextResponse.json({ errorCode: "usernameTaken" }, { status: 409 });
  }

  const now = new Date().toISOString();
  const userId = newId();
  const userRecord = {
    id: userId,
    email: email.toLowerCase(),
    passwordHash: hashPassword(password),
    displayName,
    username,
    avatarUrl: null,
    role,
    githubUsername: null,
    createdAt: now,
    updatedAt: now,
  };

  db.users.push(userRecord);
  db.developers.push({
    id: newId(),
    userId,
    username,
    githubUsername: null,
    name: displayName,
    avatarUrl: null,
    bio: "",
    githubUrl: "",
    ecosystems: ["solana"],
    declaredSkills: [],
    inferredSkills: [],
    languages: [],
    repositories: [],
    contributions: [],
    showLocation: false,
    isPublic: true,
    lastActiveAt: now,
    githubSyncedAt: null,
    followers: 0,
    publicRepos: 0,
    source: "local",
  });
  writeLocalDb(db);

  const res = NextResponse.json({ ok: true, user: toAuthUser(userRecord), needsEmailConfirm: false });
  res.cookies.set(LOCAL_SESSION_COOKIE, signLocalSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 86400,
  });
  return res;
}
