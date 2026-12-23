import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it, vi } from "vitest";
import { SCHEMA_SYNC_STATEMENTS, syncDatabaseSchema } from "../../../../scripts/sync-db-schema.mjs";
import { documents, portalSettings, projects, vaultLinks } from "./schema";

describe("Neon Postgres schema sync", () => {
  it("covers every table and column defined in Drizzle schema.ts", () => {
    const tables = [documents, portalSettings, projects, vaultLinks];
    const allSql = SCHEMA_SYNC_STATEMENTS.join("\n");

    for (const table of tables) {
      const config = getTableConfig(table);
      expect(allSql).toContain(`CREATE TABLE IF NOT EXISTS "${config.name}"`);

      for (const column of config.columns) {
        expect(allSql).toContain(`"${column.name}"`);
      }
    }
  });

  it("includes idempotent ADD COLUMN statements for newly added portal_settings columns", () => {
    const alterSql = SCHEMA_SYNC_STATEMENTS.filter((stmt) => stmt.startsWith("ALTER TABLE")).join("\n");
    for (const col of [
      "font_style",
      "show_section_nav",
      "show_theme_switcher",
      "show_print_button",
      "show_try_folio",
      "show_hub_link",
    ]) {
      expect(alterSql).toContain(`ALTER TABLE "portal_settings" ADD COLUMN IF NOT EXISTS "${col}"`);
    }
  });

  it("skips when vercelOnly is enabled outside Vercel", async () => {
    const executeQuery = vi.fn();
    const result = await syncDatabaseSchema({
      env: { DATABASE_URL: "postgres://example.test/db" },
      vercelOnly: true,
      executeQuery,
      log: () => {},
    });

    expect(result).toEqual({ ran: false, reason: "non-vercel", statementsExecuted: 0 });
    expect(executeQuery).not.toHaveBeenCalled();
  });

  it("skips when no DATABASE_URL is configured", async () => {
    const executeQuery = vi.fn();
    const result = await syncDatabaseSchema({
      env: { VERCEL: "1" },
      vercelOnly: true,
      executeQuery,
      log: () => {},
    });

    expect(result).toEqual({ ran: false, reason: "no-database-url", statementsExecuted: 0 });
    expect(executeQuery).not.toHaveBeenCalled();
  });

  it("executes all statements in order on Vercel when DATABASE_URL is set", async () => {
    const executed: string[] = [];
    const result = await syncDatabaseSchema({
      env: { VERCEL: "1", DATABASE_URL_UNPOOLED: "postgres://example.test/db" },
      vercelOnly: true,
      executeQuery: async (statement) => {
        executed.push(statement);
      },
      log: () => {},
    });

    expect(result).toEqual({ ran: true, statementsExecuted: SCHEMA_SYNC_STATEMENTS.length });
    expect(executed).toEqual(SCHEMA_SYNC_STATEMENTS);
  });
});
