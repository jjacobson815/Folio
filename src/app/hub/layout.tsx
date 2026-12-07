import type { ReactNode } from "react";
import { HubNav } from "@/components/hub/hub-nav";
import { signOut } from "@/lib/server/auth";
import { requireOwnerPageSession } from "@/lib/server/auth-guard";

export default async function HubLayout({ children }: { children: ReactNode }) {
  const owner = await requireOwnerPageSession();

  async function handleSignOut() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <HubNav ownerName={owner.name} signOutAction={handleSignOut} />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
