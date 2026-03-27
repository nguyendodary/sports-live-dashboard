import express from "express";
import path from "path";
import { eq } from "drizzle-orm";
import { db } from "./db/index";
import { matches, commentaries } from "./db/schema";
import {
  createMatchSchema,
  createCommentarySchema,
  matchIdParamSchema,
} from "./validation/schemas";
import { rateLimiter } from "./middleware/rateLimiter";
import { broadcast } from "./websocket";

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use(rateLimiter({ windowMs: 60_000, max: 100 }));

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/** GET /matches — all matches ordered by id */
app.get("/matches", async (_req, res) => {
  try {
    const rows = await db.select().from(matches).orderBy(matches.id);
    res.json(rows);
  } catch (err: any) {
    console.error("[GET /matches]", err.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /matches — create a match */
app.post("/matches", async (req, res) => {
  try {
    const parsed = createMatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten().fieldErrors });
      return;
    }
    const [match] = await db.insert(matches).values(parsed.data).returning();
    res.status(201).json(match);
  } catch (err: any) {
    console.error("[POST /matches]", err.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * POST /matches/:id/commentary — add commentary + broadcast via WebSocket.
 *
 * Flow:
 *   1. Validate route param (match id must be a number)
 *   2. Validate body (content 1-2000 chars)
 *   3. Check match exists
 *   4. INSERT commentary → RETURNING *
 *   5. broadcast() to all connected WS clients
 */
app.post("/matches/:id/commentary", async (req, res) => {
  try {
    const paramResult = matchIdParamSchema.safeParse(req.params);
    if (!paramResult.success) {
      res.status(400).json({ error: "Invalid match id" });
      return;
    }
    const matchId = paramResult.data.id;

    const bodyResult = createCommentarySchema.safeParse(req.body);
    if (!bodyResult.success) {
      res.status(400).json({ error: bodyResult.error.flatten().fieldErrors });
      return;
    }

    const [existingMatch] = await db
      .select()
      .from(matches)
      .where(eq(matches.id, matchId))
      .limit(1);

    if (!existingMatch) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    const [commentary] = await db
      .insert(commentaries)
      .values({ matchId, content: bodyResult.data.content })
      .returning();

    // Push to every connected WebSocket client
    broadcast(JSON.stringify({
      type: "commentary",
      data: { ...commentary, match: existingMatch },
    }));

    res.status(201).json(commentary);
  } catch (err: any) {
    console.error("[POST /matches/:id/commentary]", err.message);
    res.status(500).json({ error: "Internal server error" });
  }
});

export { app };
