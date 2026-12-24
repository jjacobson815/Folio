import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/server/db/client";

export const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export function hubJson(body: unknown, init?: ResponseInit): NextResponse {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", NO_STORE_HEADERS["Cache-Control"]);
  return NextResponse.json(body, { ...init, headers });
}

export function databaseNotConfiguredResponse(): NextResponse {
  return hubJson(
    { error: "Database is not configured. Set DATABASE_URL to enable Hub persistence." },
    { status: 503 },
  );
}

export function ensureDatabaseConfigured(): NextResponse | null {
  return isDatabaseConfigured() ? null : databaseNotConfiguredResponse();
}

const MAX_HUB_BODY_BYTES = 600_000;

/** Next can construct an internal localhost URL even for a request sent to 127.0.0.1.
 * Compare the browser Origin to the actual HTTP Host (not X-Forwarded-Host), using
 * the request URL's scheme. A standalone Request without Host uses its own URL. */
function matchesRequestOrigin(request: Request, origin: string): boolean {
  const url = new URL(request.url);
  const host = request.headers.get("host");
  if (host === null) return origin === url.origin;
  if (!host || /[\s,/@?#\\]/.test(host)) return false;
  try {
    const expected = new URL(url.protocol + "//" + host);
    return !expected.username && !expected.password && expected.pathname === "/" &&
      !expected.search && !expected.hash && origin === expected.origin;
  } catch {
    return false;
  }
}

/** A browser mutation must come from this exact origin. Authenticated non-browser clients
 * without fetch metadata remain supported. */
export function rejectHubMutation(request: Request): NextResponse | null {
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  if ((site !== null && !["same-origin", "none"].includes(site)) ||
      (origin !== null && !matchesRequestOrigin(request, origin))) {
    return hubJson({ error: "Request origin is not allowed." }, { status: 403 });
  }
  const length = request.headers.get("content-length");
  if (length !== null) {
    if (!/^\d+$/.test(length)) return hubJson({ error: "Invalid request body length." }, { status: 400 });
    if (Number(length) > MAX_HUB_BODY_BYTES) return bodyTooLarge();
  }
  // Next represents even a bodyless DELETE as a stream. Reject explicit
  // payload framing, not the mere presence of its Request.body object.
  if (request.method === "DELETE" &&
      ((length !== null && Number(length) > 0) || request.headers.has("transfer-encoding"))) {
    return hubJson({ error: "Unexpected request body." }, { status: 400 });
  }
  return null;
}

function bodyTooLarge(): NextResponse {
  return hubJson({ error: "Request body is too large." }, { status: 413 });
}

export async function parseJsonBody(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  const rejected = rejectHubMutation(request);
  if (rejected) return { ok: false, response: rejected };
  const reader = request.body?.getReader();
  try {
    if (!reader) throw new Error("Missing body");
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0;
    let text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_HUB_BODY_BYTES) {
        // Do not wait indefinitely for an untrusted stream's cancellation.
        void reader.cancel().catch(() => undefined);
        return { ok: false, response: bodyTooLarge() };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const data: unknown = JSON.parse(text);
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: hubJson({ error: "Invalid JSON request body." }, { status: 400 }),
    };
  } finally {
    reader?.releaseLock();
  }
}

export function isUniqueConstraintError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = "code" in error ? (error as { code?: unknown }).code : undefined;
  if (code === "23505") return true;
  const cause = "cause" in error ? (error as { cause?: unknown }).cause : undefined;
  return isUniqueConstraintError(cause);
}
