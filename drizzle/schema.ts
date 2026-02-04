import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Haikus submitted by users.
 * Each haiku consists of three lines following the 5-7-5 syllable structure.
 */
export const haikus = mysqlTable("haikus", {
  id: int("id").autoincrement().primaryKey(),
  authorName: varchar("authorName", { length: 255 }).notNull(),
  line1: varchar("line1", { length: 255 }).notNull(),
  line2: varchar("line2", { length: 255 }).notNull(),
  line3: varchar("line3", { length: 255 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Haiku = typeof haikus.$inferSelect;
export type InsertHaiku = typeof haikus.$inferInsert;

/**
 * Canvas collections for organizing themed haiku series.
 * Allows users to start fresh collections while preserving archives.
 */
export const canvasCollections = mysqlTable("canvasCollections", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  artStyle: varchar("artStyle", { length: 50 }), // Set by first submission, null until then
  isActive: int("isActive").default(1).notNull(), // 1 = active, 0 = archived
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CanvasCollection = typeof canvasCollections.$inferSelect;
export type InsertCanvasCollection = typeof canvasCollections.$inferInsert;

/**
 * AI-generated images created from cumulative haiku prompts.
 * Each image is generated based on all previous haikus plus the current one.
 */
export const generatedImages = mysqlTable("generatedImages", {
  id: int("id").autoincrement().primaryKey(),
  imageUrl: text("imageUrl").notNull(),
  fileKey: varchar("fileKey", { length: 512 }).notNull(),
  cumulativePrompt: text("cumulativePrompt").notNull(),
  artStyle: varchar("artStyle", { length: 50 }).default("watercolor").notNull(),
  haikuId: int("haikuId").notNull(),
  canvasId: int("canvasId").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type GeneratedImage = typeof generatedImages.$inferSelect;
export type InsertGeneratedImage = typeof generatedImages.$inferInsert;