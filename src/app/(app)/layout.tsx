import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUser } from "@/lib/auth/session";
import { getOwnFundingProviders } from "@/lib/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  let isFundingProvider = false;
  if (user) {
    if (user.role === "funding_provider" || user.role === "admin") {
      isFundingProvider = true;
    } else {
      const providers = await getOwnFundingProviders(user.id);
      isFundingProvider = providers.length > 0;
    }
  }

  return (
    <AppShell
      user={{
        signedIn: !!user,
        displayName: user?.displayName ?? "Guest",
        username: user?.username,
        avatarUrl: user?.avatarUrl,
        role: user?.role,
        isFundingProvider,
      }}
    >
      {children}
    </AppShell>
  );
}
