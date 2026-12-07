"use client";

import { ExternalLink, FolderKanban, KeyRound, LayoutDashboard, LogOut, Workflow } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface HubNavProps {
  ownerName: string | null;
  signOutAction: () => Promise<void>;
}

const HUB_LINKS = [
  { href: "/hub", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/hub/projects", label: "Projects", icon: FolderKanban, exact: false },
  { href: "/hub/workflows", label: "Workflows", icon: Workflow, exact: false },
  { href: "/hub/vault", label: "Vault", icon: KeyRound, exact: false },
] as const;

export function HubNav({ ownerName, signOutAction }: HubNavProps) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <nav aria-label="Private hub navigation" className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link href="/hub" className="flex items-center gap-2.5 font-semibold tracking-tight">
          <span
            aria-hidden="true"
            className="grid size-8 shrink-0 place-items-center rounded-lg bg-linear-to-br from-violet-500 to-cyan-400 text-xs font-bold text-white shadow-sm shadow-violet-500/20"
          >
            H
          </span>
          <span className="text-sm">Portal Hub</span>
        </Link>

        <ul className="flex items-center gap-1 overflow-x-auto">
          {HUB_LINKS.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
                    active
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="ml-auto flex items-center gap-2">
          {ownerName ? (
            <span className="hidden text-xs text-muted-foreground md:inline">{ownerName}</span>
          ) : null}

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md border border-border/70 px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ExternalLink className="size-3.5" />
            <span className="hidden sm:inline">Public Site</span>
          </Link>

          <form action={signOutAction}>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md border border-border/70 px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <LogOut className="size-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </form>
        </div>
      </nav>
    </header>
  );
}
