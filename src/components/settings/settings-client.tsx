"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, Moon, Plus, RefreshCw, Sun, Upload, Wallet, X } from "lucide-react";
import { GithubMark } from "@/components/developers/developer-card";
import { LanguageSwitcher, useI18n } from "@/components/providers/i18n-provider";
import { useSolanaWallet } from "@/components/providers/solana-wallet-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { ECOSYSTEMS } from "@/lib/ecosystems";
import { formatLocaleDate } from "@/lib/i18n";
import { SKILL_OPTIONS } from "@/lib/matching";
import type { AccountRole, AuthUser, Developer, FundingProvider } from "@/lib/types";
import { cn } from "@/lib/utils";

export function SettingsClient({
  user,
  profile,
  provider,
}: {
  user: AuthUser;
  profile: Developer | null;
  provider: FundingProvider | null;
}) {
  const { t, locale } = useI18n();
  const { theme, setTheme } = useTheme();
  const { publicKey: connectedWalletKey } = useSolanaWallet();
  const router = useRouter();
  const { pushToast } = useToast();

  const [displayName, setDisplayName] = useState(profile?.name ?? user.displayName);
  const [username, setUsername] = useState(profile?.username ?? user.username);
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl ?? user.avatarUrl ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [location, setLocation] = useState(profile?.location ?? "");
  const [walletAddress, setWalletAddress] = useState(profile?.walletAddress ?? "");
  const [showLocation, setShowLocation] = useState(Boolean(profile?.showLocation));
  const [isPublic, setIsPublic] = useState(profile?.isPublic !== false);
  const [ecosystems, setEcosystems] = useState<string[]>(profile?.ecosystems ?? ["solana"]);
  const [declaredSkills, setDeclaredSkills] = useState<string[]>(profile?.declaredSkills ?? []);
  const [skillDraft, setSkillDraft] = useState("");
  const [role, setRole] = useState<Exclude<AccountRole, "admin">>(
    user.role === "admin" ? "funding_provider" : user.role,
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // GitHub sync
  const [githubUsername, setGithubUsername] = useState(
    profile?.githubUsername ?? user.githubUsername ?? "",
  );
  const [syncedAt, setSyncedAt] = useState<string | null>(profile?.githubSyncedAt ?? null);
  const [syncingGithub, setSyncingGithub] = useState(false);

  // Provider organization
  const [provName, setProvName] = useState(provider?.name ?? "");
  const [provType, setProvType] = useState<FundingProvider["providerType"]>(
    provider?.providerType ?? "foundation",
  );
  const [provWeb, setProvWeb] = useState(provider?.websiteUrl ?? "");
  const [provDesc, setProvDesc] = useState(provider?.description ?? "");
  const [savingProvider, setSavingProvider] = useState(false);

  // Password change
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  function toggleEco(slug: string) {
    setEcosystems((cur) => (cur.includes(slug) ? cur.filter((x) => x !== slug) : [...cur, slug]));
  }

  function addSkill(raw: string) {
    const clean = raw.trim();
    if (!clean || clean.length > 40) return;
    if (!declaredSkills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setDeclaredSkills((cur) => [...cur, clean]);
    }
    setSkillDraft("");
  }

  function removeSkill(skill: string) {
    setDeclaredSkills((cur) => cur.filter((s) => s !== skill));
  }

  async function onUploadAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/profile/avatar", { method: "POST", body: fd });
    const data = (await res.json().catch(() => ({}))) as { avatarUrl?: string; error?: string };
    setUploadingAvatar(false);
    if (!res.ok || !data.avatarUrl) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    setAvatarUrl(data.avatarUrl);
    pushToast(t("common.savedSuccess"), "success");
    router.refresh();
  }

  async function onSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName,
        username,
        bio,
        avatarUrl,
        location,
        walletAddress,
        showLocation,
        isPublic,
        ecosystems,
        declaredSkills,
        role: user.role === "admin" ? undefined : role,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      errorCode?: string;
      username?: string;
    };
    setSavingProfile(false);
    if (!res.ok) {
      const msg = data.errorCode
        ? t(`auth.${data.errorCode}`)
        : data.error ?? t("common.errorDescription");
      pushToast(msg, "error");
      return;
    }
    pushToast(t("common.savedSuccess"), "success");
    router.refresh();
  }

  async function onSyncGithub(e: React.FormEvent) {
    e.preventDefault();
    setSyncingGithub(true);
    const res = await fetch("/api/profile/sync-github", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ githubUsername }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      githubSyncedAt?: string;
      githubUsername?: string;
    };
    setSyncingGithub(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    if (data.githubSyncedAt) setSyncedAt(data.githubSyncedAt);
    if (data.githubUsername) setGithubUsername(data.githubUsername);
    pushToast(t("settings.githubSyncedSuccess"), "success");
    router.refresh();
  }

  async function onSaveProvider(e: React.FormEvent) {
    e.preventDefault();
    setSavingProvider(true);
    const res = await fetch("/api/funding/providers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: provider?.id,
        name: provName,
        providerType: provType,
        websiteUrl: provWeb,
        description: provDesc,
        ecosystems,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setSavingProvider(false);
    if (!res.ok) {
      pushToast(data.error ?? t("common.errorDescription"), "error");
      return;
    }
    setRole("funding_provider");
    pushToast(t("common.savedSuccess"), "success");
    router.refresh();
  }

  async function onChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      pushToast(t("auth.passwordMismatch"), "error");
      return;
    }
    setSavingPassword(true);
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword }),
    });
    const data = (await res.json().catch(() => ({}))) as { errorCode?: string; message?: string };
    setSavingPassword(false);
    if (!res.ok) {
      const msg = data.errorCode ? t(`auth.${data.errorCode}`) : data.message ?? t("common.errorDescription");
      pushToast(msg, "error");
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
    pushToast(t("auth.passwordUpdated"), "success");
  }

  return (
    <div className="space-y-6">
      {/* 1. Developer Profile */}
      <Card>
        <CardHeader className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{t("settings.profileSection")}</CardTitle>
            <CardDescription>{t("settings.profileDesc")}</CardDescription>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href={`/developers/${username}`}>
              {t("common.profile")} <ArrowUpRight />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSaveProfile} className="space-y-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Avatar name={displayName} src={avatarUrl || null} className="size-16 text-lg" />
              <div className="flex-1 space-y-2">
                <Label htmlFor="avatar-url">{t("settings.avatarLabel")}</Label>
                <div className="flex flex-wrap gap-2">
                  <Input
                    id="avatar-url"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder={t("settings.avatarUrlPlaceholder")}
                    className="min-w-[220px] flex-1"
                  />
                  <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-accent">
                    <Upload className="size-3.5" />
                    {uploadingAvatar ? t("common.uploading") : t("settings.uploadAvatar")}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={onUploadAvatar}
                      className="sr-only"
                      disabled={uploadingAvatar}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="set-name">{t("auth.displayName")}</Label>
                <Input
                  id="set-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-username">{t("auth.username")}</Label>
                <Input
                  id="set-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-bio">{t("settings.bioLabel")}</Label>
              <Textarea
                id="set-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={t("settings.bioPlaceholder")}
                maxLength={500}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="set-loc">{t("settings.locationLabel")}</Label>
                <Input
                  id="set-loc"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={t("settings.locationPlaceholder")}
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="set-wallet">{t("settings.walletAddressLabel")}</Label>
                  {connectedWalletKey && (
                    <button
                      type="button"
                      onClick={() => setWalletAddress(connectedWalletKey)}
                      className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-brand hover:underline"
                    >
                      <Wallet className="size-3" /> {t("settings.useConnectedWallet")}
                    </button>
                  )}
                </div>
                <Input
                  id="set-wallet"
                  value={walletAddress}
                  onChange={(e) => setWalletAddress(e.target.value.trim())}
                  placeholder={t("settings.walletAddressPlaceholder")}
                  className="font-mono text-xs"
                />
              </div>
              <div className="flex flex-col justify-end gap-2 pb-1 sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={showLocation}
                    onChange={(e) => setShowLocation(e.target.checked)}
                    className="size-4 accent-brand"
                  />
                  {t("settings.showLocation")}
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    className="size-4 accent-brand"
                  />
                  {t("settings.publicProfile")}
                </label>
              </div>
            </div>

            {/* Ecosystems */}
            <div className="space-y-2">
              <Label>{t("settings.ecosystemsLabel")}</Label>
              <div className="flex flex-wrap gap-2">
                {ECOSYSTEMS.map((eco) => {
                  const active = ecosystems.includes(eco.slug);
                  return (
                    <button
                      key={eco.slug}
                      type="button"
                      onClick={() => toggleEco(eco.slug)}
                      aria-pressed={active}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs transition-colors",
                        active
                          ? "border-brand/50 bg-brand/15 text-brand"
                          : "border-border text-muted-foreground hover:bg-accent hover:text-foreground",
                      )}
                    >
                      <span className="size-2 rounded-full" style={{ background: eco.color }} />
                      {eco.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Self-declared skills */}
            <div className="space-y-2">
              <Label htmlFor="skill-input">{t("settings.skillsLabel")}</Label>
              <p className="text-xs text-muted-foreground">{t("settings.skillsHint")}</p>
              <div className="flex gap-2">
                <Input
                  id="skill-input"
                  value={skillDraft}
                  onChange={(e) => setSkillDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSkill(skillDraft);
                    }
                  }}
                  placeholder={t("settings.addSkillPlaceholder")}
                />
                <Button type="button" variant="secondary" onClick={() => addSkill(skillDraft)}>
                  <Plus /> {t("common.add")}
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SKILL_OPTIONS.filter((s) => !declaredSkills.includes(s))
                  .slice(0, 8)
                  .map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => addSkill(suggestion)}
                      className="rounded border border-dashed border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:border-input hover:text-foreground"
                    >
                      + {suggestion}
                    </button>
                  ))}
              </div>
              {declaredSkills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {declaredSkills.map((s) => (
                    <Badge key={s} variant="outline" className="gap-1 border-dashed pr-1">
                      {s}
                      <button
                        type="button"
                        onClick={() => removeSkill(s)}
                        aria-label={`${t("common.remove")} ${s}`}
                        className="rounded p-0.5 hover:bg-accent hover:text-danger"
                      >
                        <X className="size-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {user.role !== "admin" && (
              <div className="space-y-1.5 sm:max-w-sm">
                <Label htmlFor="set-role">{t("auth.accountRole")}</Label>
                <Select
                  id="set-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as Exclude<AccountRole, "admin">)}
                >
                  <option value="developer">{t("nav.roles.developer")}</option>
                  <option value="project_owner">{t("nav.roles.project_owner")}</option>
                  <option value="funding_provider">{t("nav.roles.funding_provider")}</option>
                </Select>
              </div>
            )}

            <div className="flex justify-end">
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? t("common.saving") : t("common.save")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 2. GitHub Integration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GithubMark className="size-4" /> {t("settings.githubSection")}
          </CardTitle>
          <CardDescription>{t("settings.githubDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSyncGithub} className="space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5 sm:max-w-sm">
                <Label htmlFor="gh-handle">{t("settings.githubUsernameLabel")}</Label>
                <Input
                  id="gh-handle"
                  value={githubUsername}
                  onChange={(e) => setGithubUsername(e.target.value)}
                  placeholder="octocat"
                  required
                />
              </div>
              <Button type="submit" variant="secondary" disabled={syncingGithub}>
                <RefreshCw className={cn("size-4", syncingGithub && "animate-spin")} />
                {syncingGithub ? t("common.syncing") : t("settings.syncGithubButton")}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {syncedAt
                ? t("settings.lastSynced", { date: formatLocaleDate(syncedAt, locale) })
                : t("settings.notSyncedYet")}
            </p>
          </form>
        </CardContent>
      </Card>

      {/* 3. Funding Provider Organization */}
      <Card>
        <CardHeader>
          <CardTitle>{t("settings.providerSetupTitle")}</CardTitle>
          <CardDescription>{t("settings.roleDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSaveProvider} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="prov-name">{t("settings.providerName")}</Label>
                <Input
                  id="prov-name"
                  value={provName}
                  onChange={(e) => setProvName(e.target.value)}
                  placeholder="Solana Builders DAO"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prov-type">{t("settings.providerType")}</Label>
                <Select
                  id="prov-type"
                  value={provType}
                  onChange={(e) => setProvType(e.target.value as FundingProvider["providerType"])}
                >
                  <option value="foundation">{t("funding.providerTypes.foundation")}</option>
                  <option value="dao">{t("funding.providerTypes.dao")}</option>
                  <option value="vc">{t("funding.providerTypes.vc")}</option>
                  <option value="corporate">{t("funding.providerTypes.corporate")}</option>
                  <option value="accelerator">{t("funding.providerTypes.accelerator")}</option>
                  <option value="community">{t("funding.providerTypes.community")}</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prov-web">{t("settings.providerWebsite")}</Label>
                <Input
                  id="prov-web"
                  type="url"
                  value={provWeb}
                  onChange={(e) => setProvWeb(e.target.value)}
                  placeholder="https://…"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prov-desc">{t("settings.providerDescription")}</Label>
              <Textarea
                id="prov-desc"
                rows={3}
                value={provDesc}
                onChange={(e) => setProvDesc(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {provider && (
                <Button asChild variant="secondary" size="sm">
                  <Link href="/funding/dashboard">
                    {t("nav.fundingDashboard")} <ArrowUpRight />
                  </Link>
                </Button>
              )}
              <Button type="submit" disabled={savingProvider} className="ml-auto">
                {savingProvider ? t("common.saving") : t("settings.saveProvider")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 0. Appearance & Interface Preferences */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <CardTitle>{t("settings.appearanceSection")}</CardTitle>
          <CardDescription>{t("settings.appearanceDesc")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          <div className="grid gap-3 sm:grid-cols-2">
            {(["dark", "light"] as const).map((mode) => {
              const active = theme === mode;
              const isDark = mode === "dark";
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTheme(mode)}
                  aria-pressed={active}
                  className={cn(
                    "group flex cursor-pointer flex-col gap-3 rounded-md border p-4 text-left transition-colors",
                    active
                      ? "border-brand bg-brand/5"
                      : "border-border bg-card-elevated/50 hover:border-input hover:bg-accent/50",
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
                      {isDark ? (
                        <Moon className="size-4 text-brand" />
                      ) : (
                        <Sun className="size-4 text-brand" />
                      )}
                      {isDark ? t("common.darkMode") : t("common.lightMode")}
                    </span>
                    <span
                      className={cn(
                        "rounded-sm border px-1.5 py-0.5 font-mono text-[10px] uppercase",
                        active
                          ? "border-brand/40 bg-brand/15 text-brand"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      {active ? t("settings.themeActive") : t("settings.themeSelect")}
                    </span>
                  </div>
                  {/* Miniature Technical Grid Preview */}
                  <div
                    className={cn(
                      "grid h-14 grid-cols-3 gap-1.5 rounded-sm border p-2",
                      isDark
                        ? "border-[#1d222c] bg-[#060709]"
                        : "border-[#dde2ea] bg-[#f7f8fa]",
                    )}
                  >
                    <div
                      className={cn(
                        "rounded-[2px] border p-1.5",
                        isDark ? "border-[#1d222c] bg-[#0e1116]" : "border-[#dde2ea] bg-[#ffffff]",
                      )}
                    >
                      <div className="h-1.5 w-8 rounded-xs bg-[#2bc0e4]" />
                      <div
                        className={cn(
                          "mt-1.5 h-1.5 w-12 rounded-xs",
                          isDark ? "bg-[#f1f4f9]/70" : "bg-[#0b0e14]/70",
                        )}
                      />
                    </div>
                    <div
                      className={cn(
                        "rounded-[2px] border p-1.5",
                        isDark ? "border-[#1d222c] bg-[#0e1116]" : "border-[#dde2ea] bg-[#ffffff]",
                      )}
                    >
                      <div className="h-1.5 w-6 rounded-xs bg-[#8b7cf6]" />
                      <div
                        className={cn(
                          "mt-1.5 h-1.5 w-10 rounded-xs",
                          isDark ? "bg-[#848e9f]/60" : "bg-[#525d6f]/60",
                        )}
                      />
                    </div>
                    <div
                      className={cn(
                        "rounded-[2px] border p-1.5",
                        isDark ? "border-[#1d222c] bg-[#0e1116]" : "border-[#dde2ea] bg-[#ffffff]",
                      )}
                    >
                      <div className="h-1.5 w-7 rounded-xs bg-[#2fb380]" />
                      <div
                        className={cn(
                          "mt-1.5 h-1.5 w-9 rounded-xs",
                          isDark ? "bg-[#848e9f]/60" : "bg-[#525d6f]/60",
                        )}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {isDark ? t("settings.darkModeDesc") : t("settings.lightModeDesc")}
                  </p>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div>
              <p className="text-xs font-medium text-foreground">{t("common.language")}</p>
              <p className="text-xs text-muted-foreground">{t("settings.languageDesc")}</p>
            </div>
            <LanguageSwitcher />
          </div>
        </CardContent>
      </Card>

      {/* 4. Security / Password */}
      <Card>
        <CardHeader>
          <CardTitle>{t("settings.securitySection")}</CardTitle>
          <CardDescription>{t("settings.securityDesc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onChangePassword} className="grid gap-4 sm:max-w-lg sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pw-new">{t("auth.newPassword")}</Label>
              <Input
                id="pw-new"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t("auth.passwordPlaceholder")}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw-conf">{t("auth.confirmPassword")}</Label>
              <Input
                id="pw-conf"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" variant="secondary" disabled={savingPassword}>
                {savingPassword ? t("common.saving") : t("auth.updatePasswordButton")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
