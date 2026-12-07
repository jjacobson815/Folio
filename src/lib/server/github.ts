import "server-only";

export interface WorkflowSummary {
  id: number;
  name: string;
  path: string;
  state: string;
  htmlUrl: string;
}

export interface WorkflowRunSummary {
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

export interface WorkflowStepSummary {
  name: string;
  status: string;
  conclusion: string | null;
  number: number;
}

export interface WorkflowJobSummary {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  htmlUrl: string;
  startedAt: string | null;
  completedAt: string | null;
  steps: WorkflowStepSummary[];
}

export interface GitHubClientOptions {
  token: string;
  allowedRepos: readonly string[];
  fetchImpl?: typeof fetch;
}

export interface GitHubEnvConfig {
  configured: boolean;
  token: string;
  allowedRepos: string[];
}

export class GitHubClientError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "GitHubClientError";
    this.status = status;
  }
}

const GITHUB_API_BASE = "https://api.github.com";
const GITHUB_API_VERSION = "2022-11-28";
const GITHUB_TIMEOUT_MS = 8000;

const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const WORKFLOW_ID_RE = /^(?:\d+|[A-Za-z0-9_.-]+\.ya?ml)$/;
const GIT_REF_RE = /^[A-Za-z0-9._/-]+$/;
const INPUT_KEY_RE = /^[A-Za-z0-9_.-]{1,100}$/;
const MAX_DISPATCH_INPUTS = 25;
const MAX_DISPATCH_INPUT_VALUE_LENGTH = 2000;

export function isValidRepo(repo: string): boolean {
  const trimmed = repo.trim();
  if (!trimmed || trimmed.length > 200 || !REPO_RE.test(trimmed)) {
    return false;
  }
  const [owner, name] = trimmed.split("/");
  if (!owner || !name) return false;
  if (owner === "." || owner === ".." || name === "." || name === "..") {
    return false;
  }
  return true;
}

export function parseAllowedRepos(raw: string | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const repos: string[] = [];

  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (!isValidRepo(trimmed)) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    repos.push(trimmed);
  }

  return repos;
}

export function isValidWorkflowId(id: string): boolean {
  const trimmed = id.trim();
  if (!trimmed || trimmed.length > 128) return false;
  if (trimmed.startsWith(".") || trimmed.includes("..")) return false;
  return WORKFLOW_ID_RE.test(trimmed);
}

export function isValidGitRef(ref: string): boolean {
  const trimmed = ref.trim();
  if (!trimmed || trimmed.length > 255) return false;
  if (!GIT_REF_RE.test(trimmed)) return false;
  if (
    trimmed.includes("..") ||
    trimmed.includes("//") ||
    trimmed.startsWith("/") ||
    trimmed.endsWith("/") ||
    trimmed.startsWith(".") ||
    trimmed.endsWith(".") ||
    trimmed.startsWith("-") ||
    trimmed.endsWith(".lock")
  ) {
    return false;
  }
  return true;
}

export function getGitHubEnvConfig(): GitHubEnvConfig {
  const token = process.env.GITHUB_WORKFLOW_TOKEN?.trim() ?? "";
  const allowedRepos = parseAllowedRepos(process.env.GITHUB_ALLOWED_REPOS);
  return {
    configured: Boolean(token) && allowedRepos.length > 0,
    token,
    allowedRepos,
  };
}

function assertAllowedRepo(
  repo: string,
  allowedRepos: readonly string[],
): { owner: string; name: string; fullName: string } {
  const trimmed = repo.trim();
  if (!isValidRepo(trimmed)) {
    throw new GitHubClientError(403, "Repository is not in the configured allowlist.");
  }

  const normalizedAllowed = parseAllowedRepos(allowedRepos.join(","));
  const matched = normalizedAllowed.find((entry) => entry.toLowerCase() === trimmed.toLowerCase());
  if (!matched) {
    throw new GitHubClientError(403, "Repository is not in the configured allowlist.");
  }

  const [owner, name] = matched.split("/");
  if (!owner || !name) {
    throw new GitHubClientError(403, "Repository is not in the configured allowlist.");
  }

  return { owner, name, fullName: matched };
}

function validateDispatchInputs(
  inputs: Record<string, string> | undefined,
): Record<string, string> | undefined {
  if (inputs === undefined) return undefined;
  if (typeof inputs !== "object" || inputs === null || Array.isArray(inputs)) {
    throw new GitHubClientError(400, "Invalid workflow dispatch inputs.");
  }

  const entries = Object.entries(inputs);
  if (entries.length > MAX_DISPATCH_INPUTS) {
    throw new GitHubClientError(400, "Too many workflow dispatch inputs.");
  }

  const sanitized: Record<string, string> = {};
  for (const [rawKey, rawValue] of entries) {
    const key = rawKey.trim();
    if (!INPUT_KEY_RE.test(key) || typeof rawValue !== "string") {
      throw new GitHubClientError(400, "Invalid workflow dispatch inputs.");
    }
    if (rawValue.length > MAX_DISPATCH_INPUT_VALUE_LENGTH) {
      throw new GitHubClientError(400, "Workflow dispatch input value is too long.");
    }
    sanitized[key] = rawValue;
  }

  return Object.keys(sanitized).length > 0 ? sanitized : undefined;
}

function sanitizeGitHubHtmlUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "https:" && parsed.hostname === "github.com") {
      return parsed.toString();
    }
  } catch {
    // Ignore invalid URLs from upstream payload.
  }
  return "";
}

function mapGitHubHttpStatus(status: number): GitHubClientError {
  if (status === 401) {
    return new GitHubClientError(401, "GitHub rejected the workflow token (unauthorized).");
  }
  if (status === 403) {
    return new GitHubClientError(403, "GitHub denied access to Actions for this repository.");
  }
  if (status === 404) {
    return new GitHubClientError(404, "Requested GitHub Actions resource was not found.");
  }
  if (status === 422) {
    return new GitHubClientError(422, "GitHub rejected the workflow dispatch parameters (ref or inputs).");
  }
  if (status === 429) {
    return new GitHubClientError(429, "GitHub API rate limit exceeded. Try again shortly.");
  }
  if (status >= 500) {
    return new GitHubClientError(502, "GitHub Actions API returned an upstream server error.");
  }
  return new GitHubClientError(status >= 400 && status < 500 ? status : 502, `GitHub Actions request failed (${status}).`);
}

async function githubFetch(
  path: string,
  opts: GitHubClientOptions,
  init: { method?: "GET" | "POST"; body?: unknown } = {},
): Promise<Response> {
  const token = opts.token.trim();
  if (!token) {
    throw new GitHubClientError(503, "GitHub workflow token is not configured.");
  }

  const fetchImpl = opts.fetchImpl ?? fetch;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "User-Agent": "folio-personal-portal",
    "X-GitHub-Api-Version": GITHUB_API_VERSION,
  };

  const requestInit: RequestInit = {
    method: init.method ?? "GET",
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
  };

  if (init.body !== undefined) {
    headers["Content-Type"] = "application/json";
    requestInit.body = JSON.stringify(init.body);
  }

  let response: Response;
  try {
    response = await fetchImpl(`${GITHUB_API_BASE}${path}`, requestInit);
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new GitHubClientError(504, "GitHub Actions request timed out.");
    }
    throw new GitHubClientError(502, "Failed to reach GitHub Actions API.");
  }

  if (!response.ok) {
    throw mapGitHubHttpStatus(response.status);
  }

  return response;
}

async function parseGitHubJson<T>(response: Response): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch {
    throw new GitHubClientError(502, "GitHub Actions returned an unreadable response.");
  }
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

interface RawWorkflow {
  id?: unknown;
  name?: unknown;
  path?: unknown;
  state?: unknown;
  html_url?: unknown;
}

interface RawWorkflowRun {
  id?: unknown;
  name?: unknown;
  workflow_id?: unknown;
  status?: unknown;
  conclusion?: unknown;
  head_branch?: unknown;
  event?: unknown;
  actor?: { login?: unknown } | null;
  html_url?: unknown;
  created_at?: unknown;
  updated_at?: unknown;
  run_started_at?: unknown;
}

interface RawStep {
  name?: unknown;
  status?: unknown;
  conclusion?: unknown;
  number?: unknown;
}

interface RawJob {
  id?: unknown;
  name?: unknown;
  status?: unknown;
  conclusion?: unknown;
  html_url?: unknown;
  started_at?: unknown;
  completed_at?: unknown;
  steps?: unknown;
}

export async function listRepoWorkflowsAndRuns(
  repo: string,
  opts: GitHubClientOptions,
): Promise<{ workflows: WorkflowSummary[]; runs: WorkflowRunSummary[] }> {
  const { owner, name } = assertAllowedRepo(repo, opts.allowedRepos);
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(name);

  const [workflowsRes, runsRes] = await Promise.all([
    githubFetch(`/repos/${encodedOwner}/${encodedRepo}/actions/workflows?per_page=50`, opts),
    githubFetch(`/repos/${encodedOwner}/${encodedRepo}/actions/runs?per_page=20`, opts),
  ]);

  const [workflowsJson, runsJson] = await Promise.all([
    parseGitHubJson<{ workflows?: RawWorkflow[] }>(workflowsRes),
    parseGitHubJson<{ workflow_runs?: RawWorkflowRun[] }>(runsRes),
  ]);

  const workflows: WorkflowSummary[] = Array.isArray(workflowsJson.workflows)
    ? workflowsJson.workflows.map((wf) => ({
        id: asNumber(wf.id),
        name: asString(wf.name, "Unnamed workflow"),
        path: asString(wf.path),
        state: asString(wf.state, "unknown"),
        htmlUrl: sanitizeGitHubHtmlUrl(wf.html_url),
      }))
    : [];

  const runs: WorkflowRunSummary[] = Array.isArray(runsJson.workflow_runs)
    ? runsJson.workflow_runs.map((run) => ({
        id: asNumber(run.id),
        name: asString(run.name, "Workflow run"),
        workflowId: asNumber(run.workflow_id),
        status: asString(run.status, "unknown"),
        conclusion: asNullableString(run.conclusion),
        branch: asString(run.head_branch, "unknown"),
        event: asString(run.event, "unknown"),
        actor: asString(run.actor?.login, "unknown"),
        htmlUrl: sanitizeGitHubHtmlUrl(run.html_url),
        createdAt: asString(run.created_at),
        updatedAt: asString(run.updated_at),
        runStartedAt: asNullableString(run.run_started_at),
      }))
    : [];

  return { workflows, runs };
}

export async function listRunJobs(
  repo: string,
  runId: number,
  opts: GitHubClientOptions,
): Promise<WorkflowJobSummary[]> {
  const { owner, name } = assertAllowedRepo(repo, opts.allowedRepos);

  if (!Number.isSafeInteger(runId) || runId <= 0) {
    throw new GitHubClientError(400, "Invalid workflow run ID.");
  }

  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(name);
  const response = await githubFetch(
    `/repos/${encodedOwner}/${encodedRepo}/actions/runs/${runId}/jobs?per_page=50`,
    opts,
  );
  const data = await parseGitHubJson<{ jobs?: RawJob[] }>(response);

  if (!Array.isArray(data.jobs)) {
    return [];
  }

  return data.jobs.map((job) => ({
    id: asNumber(job.id),
    name: asString(job.name, "Job"),
    status: asString(job.status, "unknown"),
    conclusion: asNullableString(job.conclusion),
    htmlUrl: sanitizeGitHubHtmlUrl(job.html_url),
    startedAt: asNullableString(job.started_at),
    completedAt: asNullableString(job.completed_at),
    steps: Array.isArray(job.steps)
      ? (job.steps as RawStep[]).map((step, index) => ({
          name: asString(step.name, `Step ${index + 1}`),
          status: asString(step.status, "unknown"),
          conclusion: asNullableString(step.conclusion),
          number: asNumber(step.number, index + 1),
        }))
      : [],
  }));
}

export async function triggerWorkflowDispatch(
  params: { repo: string; workflowId: string; ref: string; inputs?: Record<string, string> },
  opts: GitHubClientOptions,
): Promise<void> {
  const { owner, name } = assertAllowedRepo(params.repo, opts.allowedRepos);

  const workflowId = params.workflowId.trim();
  if (!isValidWorkflowId(workflowId)) {
    throw new GitHubClientError(400, "Invalid workflow identifier.");
  }

  const ref = params.ref.trim();
  if (!isValidGitRef(ref)) {
    throw new GitHubClientError(400, "Invalid Git branch or tag ref.");
  }

  const inputs = validateDispatchInputs(params.inputs);
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(name);
  const encodedWorkflowId = encodeURIComponent(workflowId);

  await githubFetch(
    `/repos/${encodedOwner}/${encodedRepo}/actions/workflows/${encodedWorkflowId}/dispatches`,
    opts,
    {
      method: "POST",
      body: inputs ? { ref, inputs } : { ref },
    },
  );
}
