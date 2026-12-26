"use client";

import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  KeyRound,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatSemanticDateTime, useFormValidity } from "./hub-shared";

export interface WorkflowSummaryDto {
  id: number;
  name: string;
  path: string;
  state: string;
  htmlUrl: string;
}

export interface WorkflowRunSummaryDto {
  id: number;
  name: string;
  workflowId: number;
  status: string;
  conclusion: string | null;
  branch: string;
  event: string;
  actor: string;
  htmlUrl: string;
  createdAt: string;
  updatedAt: string;
  runStartedAt: string | null;
}

export interface WorkflowStepSummaryDto {
  name: string;
  status: string;
  conclusion: string | null;
  number: number;
}

export interface WorkflowJobSummaryDto {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  htmlUrl: string;
  startedAt: string | null;
  completedAt: string | null;
  steps: WorkflowStepSummaryDto[];
}

interface WorkflowsApiResponse {
  configured: boolean;
  allowedRepos: string[];
  selectedRepo: string | null;
  workflows: WorkflowSummaryDto[];
  runs: WorkflowRunSummaryDto[];
}

interface WorkflowsConsoleProps {
  initialConfigured: boolean;
  initialAllowedRepos: string[];
}

interface DispatchInputRow {
  id: number;
  key: string;
  value: string;
}

interface JobsState {
  loading: boolean;
  error: string | null;
  jobs: WorkflowJobSummaryDto[] | null;
}

async function readApiError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body?.error === "string" && body.error.trim().length > 0) {
      return body.error;
    }
  } catch {
    // Ignore non-JSON error payloads.
  }
  return `Request failed (${response.status})`;
}

function formatDuration(run: WorkflowRunSummaryDto): string {
  if (run.status !== "completed") {
    return "In progress";
  }
  const startRaw = run.runStartedAt || run.createdAt;
  const startMs = Date.parse(startRaw);
  const endMs = Date.parse(run.updatedAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return "—";
  }
  const totalSeconds = Math.round((endMs - startMs) / 1000);
  if (totalSeconds < 60) {
    return `${totalSeconds}s`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds}s`;
}

function statusBadgeMeta(status: string, conclusion: string | null): {
  label: string;
  className: string;
  kind: "success" | "failure" | "pending" | "neutral";
} {
  if (status !== "completed") {
    return {
      label: status.replace(/_/g, " "),
      className: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400",
      kind: "pending",
    };
  }
  switch (conclusion) {
    case "success":
      return {
        label: "success",
        className: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        kind: "success",
      };
    case "failure":
    case "timed_out":
    case "startup_failure":
    case "action_required":
      return {
        label: conclusion.replace(/_/g, " "),
        className: "border-destructive/40 bg-destructive/10 text-destructive",
        kind: "failure",
      };
    default:
      return {
        label: (conclusion ?? status).replace(/_/g, " "),
        className: "border-border bg-muted text-muted-foreground",
        kind: "neutral",
      };
  }
}

function StatusBadge({ status, conclusion }: { status: string; conclusion: string | null }) {
  const meta = statusBadgeMeta(status, conclusion);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${meta.className}`}
    >
      {meta.kind === "success" ? <CheckCircle2 className="size-3" /> : null}
      {meta.kind === "failure" ? <XCircle className="size-3" /> : null}
      {meta.kind === "pending" ? <Clock className="size-3" /> : null}
      {meta.label}
    </span>
  );
}

export function WorkflowsConsole({ initialConfigured, initialAllowedRepos }: WorkflowsConsoleProps) {
  const [configured, setConfigured] = useState(initialConfigured);
  const [allowedRepos, setAllowedRepos] = useState<string[]>(initialAllowedRepos);
  const [selectedRepo, setSelectedRepo] = useState<string>(initialAllowedRepos[0] ?? "");
  const [workflows, setWorkflows] = useState<WorkflowSummaryDto[]>([]);
  const [runs, setRuns] = useState<WorkflowRunSummaryDto[]>([]);
  const [loading, setLoading] = useState(initialConfigured && initialAllowedRepos.length > 0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [expandedRunIds, setExpandedRunIds] = useState<Record<number, boolean>>({});
  const [jobsByRunId, setJobsByRunId] = useState<Record<number, JobsState>>({});

  const [dispatchOpen, setDispatchOpen] = useState(false);
  const { handleFieldEvent, resetValidity, isFieldInvalid } = useFormValidity();
  const [dispatchWorkflowId, setDispatchWorkflowId] = useState("");
  const [dispatchRef, setDispatchRef] = useState("main");
  const [dispatchInputs, setDispatchInputs] = useState<DispatchInputRow[]>([]);
  const [nextInputRowId, setNextInputRowId] = useState(1);
  const [dispatching, setDispatching] = useState(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);

  const repoRequestIdRef = useRef(0);
  const repoAbortRef = useRef<AbortController | null>(null);

  const activeWorkflows = useMemo(
    () => workflows.filter((wf) => wf.state === "active"),
    [workflows],
  );

  const loadRepoData = useCallback(async (repo: string) => {
    repoAbortRef.current?.abort();
    const controller = new AbortController();
    repoAbortRef.current = controller;
    const requestId = repoRequestIdRef.current + 1;
    repoRequestIdRef.current = requestId;

    setLoading(true);
    setError(null);
    setExpandedRunIds({});
    setJobsByRunId({});

    try {
      const query = repo ? `?repo=${encodeURIComponent(repo)}` : "";
      const response = await fetch(`/api/hub/workflows${query}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(await readApiError(response));
      }
      const data = (await response.json()) as WorkflowsApiResponse;
      if (repoRequestIdRef.current !== requestId) return;
      setConfigured(data.configured);
      setAllowedRepos(data.allowedRepos);
      if (data.selectedRepo) {
        setSelectedRepo(data.selectedRepo);
      }
      setWorkflows(data.workflows);
      setRuns(data.runs);
    } catch (err) {
      if (controller.signal.aborted || repoRequestIdRef.current !== requestId) {
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to load GitHub Actions runs.");
    } finally {
      if (repoRequestIdRef.current === requestId) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (initialConfigured && initialAllowedRepos[0]) {
      void loadRepoData(initialAllowedRepos[0]);
    }
    return () => {
      repoAbortRef.current?.abort();
    };
  }, [initialConfigured, initialAllowedRepos, loadRepoData]);

  const fetchRunJobs = useCallback(
    async (runId: number) => {
      if (!selectedRepo) return;
      const requestId = repoRequestIdRef.current;
      setJobsByRunId((prev) => ({
        ...prev,
        [runId]: { loading: true, error: null, jobs: prev[runId]?.jobs ?? null },
      }));

      try {
        const response = await fetch(
          `/api/hub/workflows/runs/${runId}/jobs?repo=${encodeURIComponent(selectedRepo)}`,
          { cache: "no-store" },
        );
        if (!response.ok) {
          throw new Error(await readApiError(response));
        }
        const data = (await response.json()) as { jobs: WorkflowJobSummaryDto[] };
        if (repoRequestIdRef.current !== requestId) return;
        setJobsByRunId((prev) => ({
          ...prev,
          [runId]: { loading: false, error: null, jobs: data.jobs },
        }));
      } catch (err) {
        if (repoRequestIdRef.current !== requestId) return;
        setJobsByRunId((prev) => ({
          ...prev,
          [runId]: {
            loading: false,
            error: err instanceof Error ? err.message : "Failed to load run jobs.",
            jobs: null,
          },
        }));
      }
    },
    [selectedRepo],
  );

  function toggleRunExpand(runId: number) {
    const nextExpanded = !expandedRunIds[runId];
    setExpandedRunIds((prev) => ({ ...prev, [runId]: nextExpanded }));
    if (nextExpanded && !jobsByRunId[runId]?.jobs && !jobsByRunId[runId]?.loading) {
      void fetchRunJobs(runId);
    }
  }

  function handleRepoChange(nextRepo: string) {
    setSelectedRepo(nextRepo);
    setNotice(null);
    void loadRepoData(nextRepo);
  }

  function openDispatchDialog() {
    const firstWorkflow = activeWorkflows[0] ?? workflows[0];
    setDispatchWorkflowId(firstWorkflow ? String(firstWorkflow.id) : "");
    setDispatchRef("main");
    setDispatchInputs([]);
    setDispatchError(null);
    setDispatchOpen(true);
    resetValidity();
  }

  function addInputRow() {
    setDispatchInputs((prev) => [...prev, { id: nextInputRowId, key: "", value: "" }]);
    setNextInputRowId((id) => id + 1);
  }

  function updateInputRow(id: number, field: "key" | "value", value: string) {
    setDispatchInputs((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  }

  function removeInputRow(id: number) {
    setDispatchInputs((prev) => prev.filter((row) => row.id !== id));
  }

  async function handleDispatchSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selectedRepo || !dispatchWorkflowId) return;

    setDispatching(true);
    setDispatchError(null);

    const inputsPayload: Record<string, string> = {};
    for (const row of dispatchInputs) {
      const k = row.key.trim();
      if (k) {
        inputsPayload[k] = row.value;
      }
    }

    try {
      const response = await fetch("/api/hub/workflows/dispatch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          repo: selectedRepo,
          workflowId: dispatchWorkflowId,
          ref: dispatchRef.trim(),
          ...(Object.keys(inputsPayload).length > 0 ? { inputs: inputsPayload } : {}),
        }),
      });
      if (!response.ok) {
        throw new Error(await readApiError(response));
      }

      const selectedWorkflow = workflows.find((wf) => String(wf.id) === dispatchWorkflowId);
      setDispatchOpen(false);
      setNotice(
        `Dispatched "${selectedWorkflow?.name ?? dispatchWorkflowId}" on ${selectedRepo}@${dispatchRef.trim()}. GitHub may take a few seconds to register the new run.`,
      );
      void loadRepoData(selectedRepo);
    } catch (err) {
      setDispatchError(err instanceof Error ? err.message : "Failed to dispatch workflow.");
    } finally {
      setDispatching(false);
    }
  }

  return (
    <div className="space-y-6">
      {!configured ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm"
        >
          <KeyRound className="mt-0.5 size-4 shrink-0 text-amber-500" />
          <div className="space-y-1">
            <p className="font-medium">GitHub Actions integration is not configured</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Set <code>GITHUB_WORKFLOW_TOKEN</code> (fine-grained PAT with <code>Actions: Read and write</code> and{" "}
              <code>Metadata: Read-only</code>) and <code>GITHUB_ALLOWED_REPOS</code> (comma-separated{" "}
              <code>owner/repo</code> list) in <code>.env.local</code> or Vercel project environment variables.
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="workflow-repo-select" className="text-xs font-medium text-muted-foreground">
            Repository
          </label>
          <select
            id="workflow-repo-select"
            value={selectedRepo}
            disabled={!configured || allowedRepos.length === 0}
            onChange={(event) => handleRepoChange(event.target.value)}
            className="h-9 min-w-56 rounded-md border border-border bg-background px-3 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            {allowedRepos.length === 0 ? (
              <option value="">No allowlisted repositories</option>
            ) : (
              allowedRepos.map((repo) => (
                <option key={repo} value={repo}>
                  {repo}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!configured || !selectedRepo || loading}
            onClick={() => {
              setNotice(null);
              void loadRepoData(selectedRepo);
            }}
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`} />
            Refresh
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!configured || workflows.length === 0 || loading}
            onClick={openDispatchDialog}
          >
            <Play className="size-3.5" />
            Run Workflow
          </Button>
        </div>
      </div>

      {notice ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="shrink-0 font-medium underline underline-offset-2"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {!configured ? null : loading && runs.length === 0 ? (
        <div className="rounded-xl border border-border/80 bg-card p-10 text-center text-xs text-muted-foreground">
          Loading recent workflow runs for <code>{selectedRepo}</code>…
        </div>
      ) : runs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
          No recent workflow runs found for <code>{selectedRepo}</code>.
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="Workflow runs"
          className="max-h-[70vh] overflow-auto rounded-xl border border-border/80 bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <table className="w-full border-collapse text-left text-xs">
            <caption className="sr-only">Workflow runs</caption>
            <thead className="sticky top-0 z-10 bg-card/95 backdrop-blur-xs">
              <tr className="border-b border-border/70 bg-muted/40 text-[11px] font-medium text-muted-foreground uppercase">
                <th className="w-9 px-3 py-2.5">
                  <span className="sr-only">Expand jobs</span>
                </th>
                <th className="px-3 py-2.5">Workflow</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Branch</th>
                <th className="px-3 py-2.5">Actor</th>
                <th className="px-3 py-2.5">Duration</th>
                <th className="px-3 py-2.5 text-right">GitHub</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {runs.map((run) => {
                const expanded = Boolean(expandedRunIds[run.id]);
                const jobState = jobsByRunId[run.id];

                return (
                  <Fragment key={run.id}>
                    <tr className="transition-colors hover:bg-muted/20">
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          aria-expanded={expanded}
                          aria-label={expanded ? `Collapse jobs for ${run.name}` : `Expand jobs for ${run.name}`}
                          onClick={() => toggleRunExpand(run.id)}
                          className="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                        </button>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-foreground">{run.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          #{run.id} · {run.event} ·{" "}
                          {(() => {
                            const formatted = formatSemanticDateTime(run.createdAt);
                            return formatted ? <time dateTime={formatted.iso}>{formatted.text}</time> : "—";
                          })()}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={run.status} conclusion={run.conclusion} />
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground">{run.branch}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">{run.actor}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">{formatDuration(run)}</td>
                      <td className="px-3 py-2.5 text-right">
                        {run.htmlUrl ? (
                          <a
                            href={run.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline"
                          >
                            View
                            <ExternalLink className="size-3" />
                          </a>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>

                    {expanded ? (
                      <tr className="bg-muted/15">
                        <td colSpan={7} className="px-6 py-4">
                          {jobState?.loading ? (
                            <p className="text-xs text-muted-foreground">Loading jobs and step logs…</p>
                          ) : jobState?.error ? (
                            <div className="flex items-center justify-between gap-2 text-xs text-destructive">
                              <span>{jobState.error}</span>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => void fetchRunJobs(run.id)}
                              >
                                Retry
                              </Button>
                            </div>
                          ) : !jobState?.jobs || jobState.jobs.length === 0 ? (
                            <p className="text-xs text-muted-foreground">No jobs recorded for this run yet.</p>
                          ) : (
                            <div className="grid gap-3 md:grid-cols-2">
                              {jobState.jobs.map((job) => (
                                <div
                                  key={job.id}
                                  className="rounded-lg border border-border/70 bg-background p-3 space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="truncate font-medium text-foreground">{job.name}</span>
                                      <StatusBadge status={job.status} conclusion={job.conclusion} />
                                    </div>
                                    {job.htmlUrl ? (
                                      <a
                                        href={job.htmlUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="shrink-0 text-[11px] text-muted-foreground hover:text-foreground hover:underline"
                                      >
                                        Logs
                                      </a>
                                    ) : null}
                                  </div>

                                  {job.steps.length > 0 ? (
                                    <ol className="space-y-1 border-t border-border/50 pt-2">
                                      {job.steps.map((step) => (
                                        <li
                                          key={`${job.id}-${step.number}`}
                                          className="flex items-center justify-between gap-2 text-[11px]"
                                        >
                                          <span className="truncate text-muted-foreground">
                                            {step.number}. {step.name}
                                          </span>
                                          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                                            {step.conclusion ?? step.status}
                                          </span>
                                        </li>
                                      ))}
                                    </ol>
                                  ) : null}
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={dispatchOpen} onOpenChange={setDispatchOpen}>
        <DialogContent>
          <DialogTitle>Run Workflow</DialogTitle>
          <DialogDescription>
            Dispatch a <code>workflow_dispatch</code> event on <code>{selectedRepo}</code>.
          </DialogDescription>

          <form
            onSubmit={handleDispatchSubmit}
            onBlurCapture={handleFieldEvent}
            onChangeCapture={handleFieldEvent}
            onInputCapture={handleFieldEvent}
            onInvalidCapture={handleFieldEvent}
            className="space-y-3"
          >
            {dispatchError ? (
              <p
                id="dispatch-form-error"
                role="alert"
                className="rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
              >
                {dispatchError}
              </p>
            ) : null}

            <label className="block space-y-1 text-xs font-medium">
              <span>Workflow *</span>
              <select
                name="workflowId"
                required
                value={dispatchWorkflowId}
                onChange={(event) => setDispatchWorkflowId(event.target.value)}
                aria-invalid={isFieldInvalid("workflowId") || Boolean(dispatchError) ? "true" : "false"}
                aria-describedby={dispatchError ? "dispatch-form-error" : undefined}
                className="h-9 w-full rounded-md border border-border bg-background px-3 text-base outline-none user-invalid:border-destructive user-invalid:focus-visible:ring-destructive/40 focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              >
                {(activeWorkflows.length > 0 ? activeWorkflows : workflows).map((wf) => (
                  <option key={wf.id} value={String(wf.id)}>
                    {wf.name} ({wf.path || wf.id})
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs font-medium">
              <span>Branch or Tag Ref *</span>
              <input
                name="ref"
                required
                value={dispatchRef}
                onChange={(event) => setDispatchRef(event.target.value)}
                maxLength={255}
                placeholder="main"
                aria-invalid={isFieldInvalid("ref") || Boolean(dispatchError) ? "true" : "false"}
                aria-describedby={dispatchError ? "dispatch-form-error" : undefined}
                className="h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-base outline-none user-invalid:border-destructive user-invalid:focus-visible:ring-destructive/40 focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              />
            </label>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">Optional Inputs</span>
                <Button type="button" variant="outline" size="sm" onClick={addInputRow}>
                  <Plus className="size-3" />
                  Add Input
                </Button>
              </div>

              {dispatchInputs.length === 0 ? (
                <p className="text-[11px] text-muted-foreground">
                  Leave empty unless the selected workflow defines <code>workflow_dispatch</code> inputs.
                </p>
              ) : (
                <div className="space-y-2">
                  {dispatchInputs.map((row) => (
                    <div key={row.id} className="flex items-center gap-2">
                      <input
                        value={row.key}
                        onChange={(event) => updateInputRow(row.id, "key", event.target.value)}
                        placeholder="input_key"
                        aria-label="Input key"
                        className="h-8 w-2/5 rounded-md border border-border bg-background px-2.5 font-mono text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-xs"
                      />
                      <input
                        value={row.value}
                        onChange={(event) => updateInputRow(row.id, "value", event.target.value)}
                        placeholder="value"
                        aria-label="Input value"
                        className="h-8 flex-1 rounded-md border border-border bg-background px-2.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Remove input row"
                        onClick={() => removeInputRow(row.id)}
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setDispatchOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={dispatching || !dispatchWorkflowId || !dispatchRef.trim()}>
                {dispatching ? "Dispatching…" : "Dispatch Run"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
