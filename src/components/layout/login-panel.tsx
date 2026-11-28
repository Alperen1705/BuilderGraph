"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { GithubMark } from "@/components/developers/developer-card";
import { LanguageSwitcher, useI18n } from "@/components/providers/i18n-provider";
import { ThemeSwitcher } from "@/components/providers/theme-provider";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createBrowserSupabase } from "@/lib/supabase/client";
import type { AccountRole } from "@/lib/types";

export function AuthShell({
  titleKey,
  subtitleKey,
  children,
}: {
  titleKey: string;
  subtitleKey: string;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-grid px-4 py-12">
      <div className="fixed right-4 top-4 z-20 flex items-center gap-2">
        <ThemeSwitcher />
        <LanguageSwitcher />
      </div>
      <div className="tech-corners surface-card w-full max-w-md space-y-6 rounded-md border border-border p-6">
        <div className="space-y-2 border-b border-border pb-4 text-center">
          <Logo className="justify-center" />
          <h1 className="pt-2 text-lg font-semibold tracking-tight">{t(titleKey)}</h1>
          <p className="text-[13px] text-muted-foreground">{t(subtitleKey)}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

function GithubOAuthButton({
  enabled,
  next,
}: {
  enabled: boolean;
  next: string;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const { pushToast } = useToast();

  async function signInGithub() {
    if (!enabled) return;
    const sb = createBrowserSupabase();
    if (!sb) return;
    setBusy(true);
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error } = await sb.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo },
    });
    if (error) {
      pushToast(error.message, "error");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        disabled={!enabled || busy}
        onClick={signInGithub}
      >
        <GithubMark className="size-4" /> {t("auth.continueWithGithub")}
      </Button>
      {!enabled && (
        <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {t("auth.githubOauthDisabled")}
        </p>
      )}
    </div>
  );
}

function LoginFormInner({ githubOAuthEnabled }: { githubOAuthEnabled: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const { pushToast } = useToast();

  const rawNext = params.get("next") ?? "/dashboard";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    params.get("error") ? t("auth.invalidCredentials") : null,
  );
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json().catch(() => ({}))) as { errorCode?: string };
    setBusy(false);
    if (!res.ok) {
      const msg = data.errorCode ? t(`auth.${data.errorCode}`) : t("auth.invalidCredentials");
      setError(msg);
      return;
    }
    pushToast(t("auth.signedInSuccess"), "success");
    router.push(next);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <GithubOAuthButton enabled={githubOAuthEnabled} next={next} />

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {t("auth.orContinueWith")}
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-3.5">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">{t("auth.email")}</Label>
          <Input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("auth.emailPlaceholder")}
            autoComplete="email"
            required
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">{t("auth.password")}</Label>
            <Link href="/forgot-password" className="text-xs text-brand hover:underline">
              {t("auth.forgotPasswordLink")}
            </Link>
          </div>
          <Input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
            required
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-danger">
            {error}
          </p>
        )}

        <Button type="submit" disabled={busy} className="w-full">
          {busy ? t("common.loading") : t("auth.signInButton")}
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        {t("auth.noAccount")}{" "}
        <Link
          href={`/register?next=${encodeURIComponent(next)}`}
          className="font-medium text-foreground hover:underline"
        >
          {t("nav.register")}
        </Link>
      </p>
    </div>
  );
}

export function LoginPanel({ githubOAuthEnabled }: { githubOAuthEnabled: boolean }) {
  return (
    <Suspense fallback={null}>
      <LoginFormInner githubOAuthEnabled={githubOAuthEnabled} />
    </Suspense>
  );
}

function RegisterFormInner({ githubOAuthEnabled }: { githubOAuthEnabled: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const { pushToast } = useToast();

  const rawNext = params.get("next") ?? "/dashboard";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";

  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<Exclude<AccountRole, "admin">>("developer");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (password !== confirmPassword) {
      setError(t("auth.passwordMismatch"));
      return;
    }
    setBusy(true);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName, username, email, password, role }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      errorCode?: string;
      message?: string;
      needsEmailConfirm?: boolean;
    };
    setBusy(false);

    if (!res.ok) {
      const msg = data.errorCode ? t(`auth.${data.errorCode}`) : data.message ?? t("common.errorDescription");
      setError(msg);
      return;
    }

    if (data.needsEmailConfirm) {
      setInfo(t("auth.checkEmailConfirm"));
      return;
    }

    pushToast(t("auth.registeredSuccess"), "success");
    router.push(role === "funding_provider" ? "/funding/dashboard" : next);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <GithubOAuthButton enabled={githubOAuthEnabled} next={next} />

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {t("auth.orContinueWith")}
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-3.5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="reg-name">{t("auth.displayName")}</Label>
            <Input
              id="reg-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={t("auth.displayNamePlaceholder")}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-username">{t("auth.username")}</Label>
            <Input
              id="reg-username"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
              placeholder={t("auth.usernamePlaceholder")}
              required
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-role">{t("auth.accountRole")}</Label>
          <Select
            id="reg-role"
            value={role}
            onChange={(e) => setRole(e.target.value as Exclude<AccountRole, "admin">)}
          >
            <option value="developer">{t("nav.roles.developer")} — {t("auth.roleDeveloperDesc")}</option>
            <option value="project_owner">{t("nav.roles.project_owner")} — {t("auth.roleOwnerDesc")}</option>
            <option value="funding_provider">{t("nav.roles.funding_provider")} — {t("auth.roleProviderDesc")}</option>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-email">{t("auth.email")}</Label>
          <Input
            id="reg-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("auth.emailPlaceholder")}
            autoComplete="email"
            required
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="reg-password">{t("auth.password")}</Label>
            <Input
              id="reg-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("auth.passwordPlaceholder")}
              autoComplete="new-password"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-confirm">{t("auth.confirmPassword")}</Label>
            <Input
              id="reg-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
              required
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs text-danger">
            {error}
          </p>
        )}
        {info && (
          <p role="status" className="rounded-md border border-success/30 bg-success/10 p-2.5 text-xs text-success">
            {info}
          </p>
        )}

        <Button type="submit" disabled={busy} className="w-full">
          {busy ? t("common.loading") : t("auth.registerButton")}
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        {t("auth.haveAccount")}{" "}
        <Link
          href={`/login?next=${encodeURIComponent(next)}`}
          className="font-medium text-foreground hover:underline"
        >
          {t("nav.signIn")}
        </Link>
      </p>
    </div>
  );
}

export function RegisterPanel({ githubOAuthEnabled }: { githubOAuthEnabled: boolean }) {
  return (
    <Suspense fallback={null}>
      <RegisterFormInner githubOAuthEnabled={githubOAuthEnabled} />
    </Suspense>
  );
}
