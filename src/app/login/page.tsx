import { ArrowLeft, Lock, LogIn, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { signIn } from "@/lib/server/auth";

function readParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

function resolveSafeCallbackUrl(raw: string | string[] | undefined): string {
  const candidate = readParam(raw)?.trim();
  if (!candidate) {
    return "/hub";
  }

  if (
    candidate === "/hub" ||
    (candidate.startsWith("/hub/") && !candidate.includes("\\") && !/[\r\n]/.test(candidate))
  ) {
    return candidate;
  }

  return "/hub";
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const safeCallbackUrl = resolveSafeCallbackUrl(params.callbackUrl);
  const error = readParam(params.error);

  async function signInWithGitHub() {
    "use server";
    await signIn("github", { redirectTo: safeCallbackUrl });
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-md rounded-2xl border border-border/80 bg-card p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br from-violet-500 to-cyan-400 text-white shadow-sm shadow-violet-500/20"
          >
            <Lock className="size-5" />
          </span>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Private Hub Sign In</h1>
            <p className="text-xs text-muted-foreground">Single-owner GitHub authentication</p>
          </div>
        </div>

        {error === "AccessDenied" ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-3 text-xs text-destructive"
          >
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-semibold">Access denied</p>
              <p className="mt-0.5 text-destructive/90">
                This private control plane is restricted to the configured portfolio owner&apos;s GitHub account.
              </p>
            </div>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-3 text-xs text-destructive"
          >
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-semibold">Sign-in could not be completed</p>
              <p className="mt-0.5 text-destructive/90">
                Please verify your GitHub OAuth configuration and try again.
              </p>
            </div>
          </div>
        ) : null}

        <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
          Authenticate with GitHub (<code className="rounded bg-muted px-1.5 py-0.5 text-xs">read:user</code>) to
          access the private portal hub.
        </p>

        <form action={signInWithGitHub}>
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-foreground px-4 py-2.5 text-sm font-medium text-background transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <LogIn className="size-4" />
            Continue with GitHub
          </button>
        </form>

        <div className="mt-6 border-t border-border/70 pt-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Back to public portfolio
          </Link>
        </div>
      </div>
    </div>
  );
}
