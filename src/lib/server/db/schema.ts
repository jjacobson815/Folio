import { bigint, boolean, integer, jsonb, pgTable, text } from "drizzle-orm/pg-core";

export const documents = pgTable("documents", {
  id: text("id").primaryKey(),
  title: text("title").notNull().default(""),
  name: text("name").notNull().default(""),
  source: text("source").notNull(),
  formatPreference: text("format_preference").notNull().default("auto"),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
});

export const portalSettings = pgTable("portal_settings", {
  id: text("id").primaryKey(),
  activeDocumentId: text("active_document_id"),
  publishedDocumentId: text("published_document_id"),
  defaultTheme: text("default_theme").notNull().default("minimal"),
  fontStyle: text("font_style").notNull().default("theme-default"),
  showSectionNav: boolean("show_section_nav").notNull().default(true),
  showThemeSwitcher: boolean("show_theme_switcher").notNull().default(true),
  showPrintButton: boolean("show_print_button").notNull().default(true),
  showTryFolio: boolean("show_try_folio").notNull().default(true),
  showHubLink: boolean("show_hub_link").notNull().default(true),
  heroHeadline: text("hero_headline").notNull().default(""),
  heroSubheadline: text("hero_subheadline").notNull().default(""),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
});

export const projects = pgTable("projects", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  tagline: text("tagline").notNull().default(""),
  description: text("description").notNull().default(""),
  demoMode: text("demo_mode").notNull().default("external"),
  demoUrl: text("demo_url").notNull(),
  repoUrl: text("repo_url").notNull().default(""),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  status: text("status").notNull().default("live"),
  featured: boolean("featured").notNull().default(false),
  published: boolean("published").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
});

export const vaultLinks = pgTable("vault_links", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  url: text("url").notNull(),
  category: text("category").notNull().default("tool"),
  notes: text("notes").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: bigint("created_at", { mode: "number" }).notNull(),
  updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
});
