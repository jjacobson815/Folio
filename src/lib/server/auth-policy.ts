export interface OwnerSessionLike {
  user?: {
    githubId?: string | null;
    name?: string | null;
  } | null;
}

export type OwnerAccessDecision =
  | { ok: true; githubId: string }
  | { ok: false; status: 401 | 403; error: string };

const NUMERIC_GITHUB_ID_PATTERN = /^\d+$/;

/**
 * Fail-closed check comparing a candidate GitHub user ID against the configured
 * `ALLOWED_GITHUB_ID`. Unset, blank, or non-numeric values always return `false`.
 */
export function isOwnerGitHubId(
  candidateId: string | number | null | undefined,
  allowedId: string | undefined,
): boolean {
  if (allowedId === undefined || candidateId === null || candidateId === undefined) {
    return false;
  }

  const normalizedAllowed = allowedId.trim();
  const normalizedCandidate = String(candidateId).trim();

  if (!normalizedAllowed || !normalizedCandidate) {
    return false;
  }

  if (!NUMERIC_GITHUB_ID_PATTERN.test(normalizedAllowed) || !NUMERIC_GITHUB_ID_PATTERN.test(normalizedCandidate)) {
    return false;
  }

  return normalizedCandidate === normalizedAllowed;
}

/**
 * Evaluates whether a resolved session belongs to the configured single owner.
 * Returns `401` when unauthenticated and `403` when authenticated as a non-owner
 * or when `ALLOWED_GITHUB_ID` is unset/blank.
 */
export function evaluateOwnerAccess(
  session: OwnerSessionLike | null,
  allowedId: string | undefined,
): OwnerAccessDecision {
  if (!session?.user) {
    return {
      ok: false,
      status: 401,
      error: "Authentication required",
    };
  }

  if (!isOwnerGitHubId(session.user.githubId, allowedId)) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden",
    };
  }

  return {
    ok: true,
    githubId: String(session.user.githubId).trim(),
  };
}
