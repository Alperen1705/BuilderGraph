"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuthShell } from "@/components/layout/login-panel";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

function ResetFormInner() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const { pushToast } = useToast();
  const token = params.get("token");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError(t("auth.passwordMismatch"));
      return;
    }
    setBusy(true);
    const res = token
      ? await fetch("/api/auth/reset", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, newPassword }),
        })
      : await fetch("/api/auth/password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newPassword }),
        });

    const data = (await res.json().catch(() => ({}))) as { errorCode?: string };
    setBusy(false);

    if (!res.ok) {
      setError(data.errorCode ? t(`auth.${data.errorCode}`) : t("common.errorDescription"));
      return;
    }

    pushToast(t("auth.passwordUpdated"), "success");
    router.push("/login");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {token && (
        <p className="rounded-md border border-brand/30 bg-brand/10 p-2.5 text-xs text-brand">
          {t("auth.localResetReady")}
        </p>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="npw">{t("auth.newPassword")}</Label>
        <Input
          id="npw"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder={t("auth.passwordPlaceholder")}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cpw">{t("auth.confirmPassword")}</Label>
        <Input
          id="cpw"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="••••••••"
          required
        />
      </div>
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy} className="w-full">
        {busy ? t("common.loading") : t("auth.updatePasswordButton")}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        <Link href="/login" className="hover:text-foreground hover:underline">
          ← {t("auth.backToSignIn")}
        </Link>
      </p>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell titleKey="auth.resetTitle" subtitleKey="auth.resetSubtitle">
      <Suspense fallback={null}>
        <ResetFormInner />
      </Suspense>
    </AuthShell>
  );
}
