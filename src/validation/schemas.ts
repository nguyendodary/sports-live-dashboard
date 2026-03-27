import { z } from "zod";

// ---------- Match Validation ----------

export const matchStatusEnum = z.enum(["live", "finished"]);

export const createMatchSchema = z.object({
  homeTeam: z.string().min(1, "homeTeam is required").max(100),
  awayTeam: z.string().min(1, "awayTeam is required").max(100),
  score: z.string().max(20).default("0 - 0"),
  status: matchStatusEnum.default("live"),
});

export const updateMatchSchema = createMatchSchema.partial();

// ---------- Commentary Validation ----------

export const createCommentarySchema = z.object({
  content: z
    .string()
    .min(1, "content is required")
    .max(2000, "content must be at most 2000 characters"),
});

export const matchIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, "id must be a positive integer").transform(Number),
});
