import { VaultManager } from "@/components/hub/vault-manager";
import type { VaultLink } from "@/lib/portal/types";
import { requireOwnerPageSession } from "@/lib/server/auth-guard";
import { isDatabaseConfigured } from "@/lib/server/db/client";
import { listVaultLinks } from "@/lib/server/db/portal-store";

export const dynamic = "force-dynamic";

export default async function HubVaultPage() {
  await requireOwnerPageSession();

  const dbConfigured = isDatabaseConfigured();
  let dbError: string | null = null;
  let links: VaultLink[] = [];

  if (dbConfigured) {
    try {
      links = await listVaultLinks();
    } catch (error) {
      console.error("Failed to load Hub Vault data from Neon Postgres:", error);
      dbError = "Failed to query Neon Postgres. Verify DATABASE_URL and schema.";
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Private Bookmarks</p>
        <h1 className="text-2xl font-semibold tracking-tight">Quick-Access Vault</h1>
        <p className="text-sm text-muted-foreground">
          Owner-only launcher for cloud consoles, homelab dashboards, workflow links, and engineering tools.
        </p>
      </div>

      <VaultManager dbConfigured={dbConfigured} dbError={dbError} initialLinks={links} />
    </div>
  );
}
