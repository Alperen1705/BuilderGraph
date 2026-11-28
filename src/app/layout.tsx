import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { CommandPaletteProvider } from "@/components/layout/command-palette";
import { I18nProvider } from "@/components/providers/i18n-provider";
import { SolanaWalletProvider } from "@/components/providers/solana-wallet-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { getServerI18n } from "@/lib/i18n/server";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { getServerTheme } from "@/lib/theme-server";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerI18n();
  return {
    title: {
      default: `${t("common.appName")} — ${t("common.tagline")}`,
      template: `%s · ${t("common.appName")}`,
    },
    description: t("landing.heroSubtitle"),
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#060709" },
    { media: "(prefers-color-scheme: light)", color: "#f7f8fa" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [{ locale }, theme] = await Promise.all([getServerI18n(), getServerTheme()]);
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${theme} ${GeistSans.variable} ${GeistMono.variable}`}
      style={{ colorScheme: theme }}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <I18nProvider initialLocale={locale}>
          <ThemeProvider initialTheme={theme}>
            <ToastProvider>
              <SolanaWalletProvider>
                <CommandPaletteProvider>{children}</CommandPaletteProvider>
              </SolanaWalletProvider>
            </ToastProvider>
          </ThemeProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
