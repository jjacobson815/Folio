import { pathToFileURL } from "node:url";
import { neon } from "@neondatabase/serverless";

/**
 * Additive, idempotent DDL statements matching src/lib/server/db/schema.ts.
 * Safe to run on every Vercel deployment: never drops tables, columns, or data.
 * @type {readonly string[]}
 */
export const SCHEMA_SYNC_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS "documents" (
    "id" text PRIMARY KEY NOT NULL,
    "title" text DEFAULT '' NOT NULL,
    "name" text DEFAULT '' NOT NULL,
    "source" text NOT NULL,
    "format_preference" text DEFAULT 'auto' NOT NULL,
    "created_at" bigint NOT NULL,
    "updated_at" bigint NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "portal_settings" (
    "id" text PRIMARY KEY NOT NULL,
    "active_document_id" text,
    "published_document_id" text,
    "default_theme" text DEFAULT 'minimal' NOT NULL,
    "font_style" text DEFAULT 'theme-default' NOT NULL,
    "show_section_nav" boolean DEFAULT true NOT NULL,
    "show_theme_switcher" boolean DEFAULT true NOT NULL,
    "show_print_button" boolean DEFAULT true NOT NULL,
    "show_try_folio" boolean DEFAULT true NOT NULL,
    "show_hub_link" boolean DEFAULT true NOT NULL,
    "hero_headline" text DEFAULT '' NOT NULL,
    "hero_subheadline" text DEFAULT '' NOT NULL,
    "updated_at" bigint NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "projects" (
    "id" text PRIMARY KEY NOT NULL,
    "slug" text NOT NULL UNIQUE,
    "title" text NOT NULL,
    "tagline" text DEFAULT '' NOT NULL,
    "description" text DEFAULT '' NOT NULL,
    "demo_mode" text DEFAULT 'external' NOT NULL,
    "demo_url" text NOT NULL,
    "repo_url" text DEFAULT '' NOT NULL,
    "tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
    "status" text DEFAULT 'live' NOT NULL,
    "featured" boolean DEFAULT false NOT NULL,
    "published" boolean DEFAULT false NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "created_at" bigint NOT NULL,
    "updated_at" bigint NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "vault_links" (
    "id" text PRIMARY KEY NOT NULL,
    "title" text NOT NULL,
    "url" text NOT NULL,
    "category" text DEFAULT 'tool' NOT NULL,
    "notes" text DEFAULT '' NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "created_at" bigint NOT NULL,
    "updated_at" bigint NOT NULL
  )`,
  `ALTER TABLE "portal_settings" ADD COLUMN IF NOT EXISTS "font_style" text DEFAULT 'theme-default' NOT NULL`,
  `ALTER TABLE "portal_settings" ADD COLUMN IF NOT EXISTS "show_section_nav" boolean DEFAULT true NOT NULL`,
  `ALTER TABLE "portal_settings" ADD COLUMN IF NOT EXISTS "show_theme_switcher" boolean DEFAULT true NOT NULL`,
  `ALTER TABLE "portal_settings" ADD COLUMN IF NOT EXISTS "show_print_button" boolean DEFAULT true NOT NULL`,
  `ALTER TABLE "portal_settings" ADD COLUMN IF NOT EXISTS "show_try_folio" boolean DEFAULT true NOT NULL`,
  `ALTER TABLE "portal_settings" ADD COLUMN IF NOT EXISTS "show_hub_link" boolean DEFAULT true NOT NULL`,
];

/**
 * @param {{
 *   env?: Record<string, string | undefined>;
 *   vercelOnly?: boolean;
 *   executeQuery?: (statement: string) => Promise<unknown>;
 *   log?: (message: string) => void;
 * }} [options]
 * @returns {Promise<{ ran: boolean; reason?: string; statementsExecuted: number }>}
 */
export async function syncDatabaseSchema(options = {}) {
  const env = options.env ?? process.env;
  const vercelOnly = options.vercelOnly ?? false;
  const log = options.log ?? console.log;

  if (vercelOnly && env.VERCEL !== "1") {
    return { ran: false, reason: "non-vercel", statementsExecuted: 0 };
  }

  const connectionString = env.DATABASE_URL_UNPOOLED?.trim() || env.DATABASE_URL?.trim();
  if (!connectionString) {
    return { ran: false, reason: "no-database-url", statementsExecuted: 0 };
  }

  let executeQuery = options.executeQuery;
  if (!executeQuery) {
    const sql = neon(connectionString);
    executeQuery = (statement) => sql.query(statement);
  }

  for (const statement of SCHEMA_SYNC_STATEMENTS) {
    await executeQuery(statement);
  }

  log(`[db:sync] Verified Postgres schema (${SCHEMA_SYNC_STATEMENTS.length} statements applied).`);
  return { ran: true, statementsExecuted: SCHEMA_SYNC_STATEMENTS.length };
}

const isEntryPoint =
  typeof process.argv[1] === "string" && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntryPoint) {
  const args = new Set(process.argv.slice(2));
  const vercelOnly = args.has("--vercel-only") && !args.has("--apply");
  syncDatabaseSchema({ vercelOnly }).catch((error) => {
    console.error("[db:sync] Failed to sync Postgres schema:", error);
    process.exit(1);
  });
}
