"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthShell } from "@/components/layout/login-panel";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    const res = await fetch("/api/auth/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      errorCode?: string;
      mode?: string;
      resetPath?: string | null;
    };
    setBusy(false);

    if (!res.ok) {
      setError(data.errorCode ? t(`auth.${data.errorCode}`) : t("common.errorDescription"));
      return;
    }

    if (data.mode === "local" && data.resetPath) {
      router.push(data.resetPath);
      return;
    }
    setMessage(t("auth.resetEmailSent"));
  }

  return (
    <AuthShell titleKey="auth.forgotTitle" subtitleKey="auth.forgotSubtitle">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="reset-email">{t("auth.email")}</Label>
          <Input
            id="reset-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("auth.emailPlaceholder")}
            required
          />
        </div>
        {error && (
          <p role="alert" className="text-xs text-danger">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="rounded-md border border-success/30 bg-success/10 p-2.5 text-xs text-success">
            {message}
          </p>
        )}
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? t("common.loading") : t("auth.sendResetLink")}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          <Link href="/login" className="hover:text-foreground hover:underline">
            ← {t("auth.backToSignIn")}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
