import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
} from "drizzle-orm/pg-core";

/**
 * matches table — stores live/finished match data.
 * 'status' is constrained to 'live' | 'finished' via application-level Zod validation
 * (Drizzle text() doesn't natively enforce CHECK constraints in the schema definition,
 * but we validate before insert/update).
 */
export const matches = pgTable("matches", {
  id: serial("id").primaryKey(),
  homeTeam: text("home_team").notNull(),
  awayTeam: text("away_team").notNull(),
  score: text("score").notNull().default("0 - 0"),
  status: text("status").notNull().default("live"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/**
 * commentaries table — stores per-match live commentary events.
 * Each row references a match via 'matchId' and carries a timestamp
 * that defaults to the current time on insert.
 */
export const commentaries = pgTable("commentaries", {
  id: serial("id").primaryKey(),
  matchId: integer("match_id")
    .notNull()
    .references(() => matches.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});
