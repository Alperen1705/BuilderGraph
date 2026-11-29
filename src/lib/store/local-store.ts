import "server-only";

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type {
  AccountRole,
  ApplicationDocument,
  AuthUser,
  Developer,
  FundingApplication,
  FundingMilestone,
  FundingOpportunity,
  FundingProvider,
  FundingReview,
  Hackathon,
  HackathonProject,
  ModerationReport,
  Project,
  ProjectFundingRecord,
} from "@/lib/types";

const DATA_DIR = path.join(process.cwd(), ".local-data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

export interface LocalUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  role: AccountRole;
  githubUsername: string | null;
  resetTokenHash?: string | null;
  resetTokenExpiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LocalDatabase {
  users: LocalUserRecord[];
  developers: Developer[];
  projects: Project[];
  fundingProviders: FundingProvider[];
  fundingOpportunities: FundingOpportunity[];
  fundingApplications: FundingApplication[];
  fundingRecords: ProjectFundingRecord[];
  moderationReports: ModerationReport[];
  hackathons: Hackathon[];
  hackathonProjects: HackathonProject[];
}

function emptyDb(): LocalDatabase {
  return {
    users: [],
    developers: [],
    projects: [],
    fundingProviders: [],
    fundingOpportunities: [],
    fundingApplications: [],
    fundingRecords: [],
    moderationReports: [],
    hackathons: [],
    hackathonProjects: [],
  };
}

export function isReadOnlyServerlessRuntime(): boolean {
  return (
    process.env.VERCEL === "1" ||
    Boolean(process.env.VERCEL_ENV) ||
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME)
  );
}

function ensureDirs() {
  if (isReadOnlyServerlessRuntime()) {
    throw new Error(
      "Local filesystem persistence is unavailable in a read-only serverless environment. Configure Supabase for persistent storage.",
    );
  }
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export function readLocalDb(): LocalDatabase {
  if (isReadOnlyServerlessRuntime()) {
    if (!fs.existsSync(DB_FILE)) {
      return emptyDb();
    }
    try {
      const raw = fs.readFileSync(DB_FILE, "utf8");
      const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
      return { ...emptyDb(), ...parsed };
    } catch {
      return emptyDb();
    }
  }

  ensureDirs();
  if (!fs.existsSync(DB_FILE)) {
    const initial = emptyDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    return { ...emptyDb(), ...parsed };
  } catch {
    return emptyDb();
  }
}

export function writeLocalDb(db: LocalDatabase): void {
  ensureDirs();
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmp, DB_FILE);
}

/* -------------------------------------------------------------------------- */
/* Password & Token Cryptography                                              */
/* -------------------------------------------------------------------------- */

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function secretKey(): string {
  return process.env.LOCAL_AUTH_SECRET || "buildergraph-local-dev-secret-key";
}

export function signLocalSession(userId: string): string {
  const exp = Date.now() + 30 * 86_400_000;
  const payload = `${userId}.${exp}`;
  const sig = crypto.createHmac("sha256", secretKey()).update(payload).digest("base64url");
  return `${Buffer.from(payload, "utf8").toString("base64url")}.${sig}`;
}

export function verifyLocalSession(token: string | undefined | null): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  try {
    const payload = Buffer.from(parts[0]!, "base64url").toString("utf8");
    const expectedSig = crypto.createHmac("sha256", secretKey()).update(payload).digest("base64url");
    const a = Buffer.from(parts[1]!);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const [userId, expStr] = payload.split(".");
    if (!userId || !expStr || Number(expStr) < Date.now()) return null;
    return userId;
  } catch {
    return null;
  }
}

export function toAuthUser(u: LocalUserRecord): AuthUser {
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    username: u.username,
    avatarUrl: u.avatarUrl,
    role: u.role,
    githubUsername: u.githubUsername,
    authMode: "local",
  };
}

export function createResetToken(email: string): string | null {
  const db = readLocalDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (!user) return null;
  const rawToken = crypto.randomBytes(24).toString("hex");
  user.resetTokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  user.resetTokenExpiresAt = new Date(Date.now() + 3600_000).toISOString();
  user.updatedAt = new Date().toISOString();
  writeLocalDb(db);
  return rawToken;
}

export function consumeResetToken(rawToken: string, newPassword: string): boolean {
  const db = readLocalDb();
  const hash = crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
  const user = db.users.find(
    (u) =>
      u.resetTokenHash === hash &&
      u.resetTokenExpiresAt &&
      new Date(u.resetTokenExpiresAt).getTime() > Date.now(),
  );
  if (!user) return false;
  user.passwordHash = hashPassword(newPassword);
  user.resetTokenHash = null;
  user.resetTokenExpiresAt = null;
  user.updatedAt = new Date().toISOString();
  writeLocalDb(db);
  return true;
}

/* -------------------------------------------------------------------------- */
/* Local Private & Public File Storage                                        */
/* -------------------------------------------------------------------------- */

export function saveLocalUpload(bucket: "avatars" | "funding-documents", subPath: string, bytes: Buffer): string {
  ensureDirs();
  const safeSub = subPath.replace(/[^a-zA-Z0-9._/-]/g, "_").replace(/\.\./g, "_");
  const fullPath = path.join(UPLOADS_DIR, bucket, safeSub);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, bytes);
  return `${bucket}/${safeSub}`;
}

export function readLocalUpload(storagePath: string): Buffer | null {
  if (!isReadOnlyServerlessRuntime()) {
    ensureDirs();
  }
  const normalized = path.normalize(storagePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(UPLOADS_DIR, normalized);
  if (!fullPath.startsWith(UPLOADS_DIR) || !fs.existsSync(fullPath)) return null;
  return fs.readFileSync(fullPath);
}

/* -------------------------------------------------------------------------- */
/* Helpers for IDs & Slugs                                                    */
/* -------------------------------------------------------------------------- */

export function newId(): string {
  return crypto.randomUUID();
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 52);
  return base.length >= 2 ? base : `item-${crypto.randomBytes(3).toString("hex")}`;
}

export type { ApplicationDocument, FundingMilestone, FundingReview };
