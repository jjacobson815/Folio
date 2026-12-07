import { WorkflowsConsole } from "@/components/hub/workflows-console";
import { requireOwnerPageSession } from "@/lib/server/auth-guard";
import { getGitHubEnvConfig } from "@/lib/server/github";

export const dynamic = "force-dynamic";

export default async function HubWorkflowsPage() {
  await requireOwnerPageSession();
  const { configured, allowedRepos } = getGitHubEnvConfig();

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Remote Automation</p>
        <h1 className="text-2xl font-semibold tracking-tight">GitHub Actions Console</h1>
        <p className="text-sm text-muted-foreground">
          Inspect recent runs, drill into job steps, and trigger <code>workflow_dispatch</code> runs on allowlisted
          repositories.
        </p>
      </div>

      <WorkflowsConsole initialConfigured={configured} initialAllowedRepos={allowedRepos} />
    </div>
  );
}
