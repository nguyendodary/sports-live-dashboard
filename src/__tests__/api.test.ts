import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app, server, wss } from "../server";

// ---------------------------------------------------------------------------
// Integration tests for REST API endpoints.
// These hit the real database — make sure PostgreSQL is running and seeded.
// ---------------------------------------------------------------------------

let testMatchId: number;

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, resolve));
  // Grab the first available match ID so tests are not brittle
  const res = await request(app).get("/matches");
  testMatchId = res.body[0].id;
});

afterAll(async () => {
  wss.clients.forEach((c) => c.close());
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

// ==========================================================================
// GET /matches
// ==========================================================================
describe("GET /matches", () => {
  it("returns 200 with an array of matches", async () => {
    const res = await request(app).get("/matches");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it("returns matches with expected shape", async () => {
    const res = await request(app).get("/matches");
    expect(res.body.length).toBeGreaterThan(0);

    const match = res.body[0];
    expect(match).toHaveProperty("id");
    expect(match).toHaveProperty("homeTeam");
    expect(match).toHaveProperty("awayTeam");
    expect(match).toHaveProperty("score");
    expect(match).toHaveProperty("status");
    expect(["live", "finished"]).toContain(match.status);
  });

  it("returns matches ordered by id", async () => {
    const res = await request(app).get("/matches");
    const ids = res.body.map((m: any) => m.id);
    for (let i = 1; i < ids.length; i++) {
      expect(ids[i]).toBeGreaterThan(ids[i - 1]);
    }
  });

  it("returns Premier League team names", async () => {
    const res = await request(app).get("/matches");
    const teams = new Set<string>();
    res.body.forEach((m: any) => {
      teams.add(m.homeTeam);
      teams.add(m.awayTeam);
    });
    // At least some well-known PL clubs should be present
    const names = [...teams].join(" ");
    expect(names).toMatch(/Arsenal|Liverpool|Chelsea|Man City|Man United/);
  });
});

// ==========================================================================
// POST /matches
// ==========================================================================
describe("POST /matches", () => {
  it("creates a new match with valid data", async () => {
    const res = await request(app)
      .post("/matches")
      .send({ homeTeam: "Test United", awayTeam: "Test City" });

    expect(res.status).toBe(201);
    expect(res.body.homeTeam).toBe("Test United");
    expect(res.body.awayTeam).toBe("Test City");
    expect(res.body.score).toBe("0 - 0");
    expect(res.body.status).toBe("live");
    expect(res.body.id).toBeDefined();
  });

  it("creates a match with custom score and status", async () => {
    const res = await request(app)
      .post("/matches")
      .send({
        homeTeam: "Team A",
        awayTeam: "Team B",
        score: "2 - 1",
        status: "finished",
      });

    expect(res.status).toBe(201);
    expect(res.body.score).toBe("2 - 1");
    expect(res.body.status).toBe("finished");
  });

  it("rejects missing homeTeam with 400", async () => {
    const res = await request(app)
      .post("/matches")
      .send({ awayTeam: "Test City" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it("rejects missing awayTeam with 400", async () => {
    const res = await request(app)
      .post("/matches")
      .send({ homeTeam: "Test United" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it("rejects empty homeTeam with 400", async () => {
    const res = await request(app)
      .post("/matches")
      .send({ homeTeam: "", awayTeam: "Test City" });

    expect(res.status).toBe(400);
  });

  it("rejects invalid status with 400", async () => {
    const res = await request(app)
      .post("/matches")
      .send({ homeTeam: "A", awayTeam: "B", status: "invalid" });

    expect(res.status).toBe(400);
  });
});

// ==========================================================================
// POST /matches/:id/commentary
// ==========================================================================
describe("POST /matches/:id/commentary", () => {
  it("adds commentary to an existing match", async () => {
    const res = await request(app)
      .post(`/matches/${testMatchId}/commentary`)
      .send({ content: "Test commentary from integration test" });

    expect(res.status).toBe(201);
    expect(res.body.matchId).toBe(testMatchId);
    expect(res.body.content).toBe("Test commentary from integration test");
    expect(res.body.id).toBeDefined();
    expect(res.body.timestamp).toBeDefined();
  });

  it("adds commentary to another match", async () => {
    const resAll = await request(app).get("/matches");
    const secondId = resAll.body[1].id;

    const res = await request(app)
      .post(`/matches/${secondId}/commentary`)
      .send({ content: "Commentary for second match" });

    expect(res.status).toBe(201);
    expect(res.body.matchId).toBe(secondId);
  });

  it("returns 404 for non-existent match", async () => {
    const res = await request(app)
      .post("/matches/99999/commentary")
      .send({ content: "This should fail" });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe("Match not found");
  });

  it("rejects invalid match id with 400", async () => {
    const res = await request(app)
      .post("/matches/abc/commentary")
      .send({ content: "Invalid match id" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Invalid match id");
  });

  it("rejects empty content with 400", async () => {
    const res = await request(app)
      .post(`/matches/${testMatchId}/commentary`)
      .send({ content: "" });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it("rejects missing content with 400", async () => {
    const res = await request(app)
      .post(`/matches/${testMatchId}/commentary`)
      .send({});

    expect(res.status).toBe(400);
  });

  it("rejects content over 2000 chars with 400", async () => {
    const res = await request(app)
      .post(`/matches/${testMatchId}/commentary`)
      .send({ content: "A".repeat(2001) });

    expect(res.status).toBe(400);
  });

  it("accepts content at exactly 2000 chars", async () => {
    const res = await request(app)
      .post(`/matches/${testMatchId}/commentary`)
      .send({ content: "A".repeat(2000) });

    expect(res.status).toBe(201);
  });
});

// ==========================================================================
// Rate limiting
// ==========================================================================
describe("Rate limiting", () => {
  it("returns 429 after exceeding rate limit", async () => {
    const promises = Array.from({ length: 101 }, () =>
      request(app).get("/matches")
    );
    const results = await Promise.all(promises);
    const rateLimited = results.filter((r) => r.status === 429);
    expect(rateLimited.length).toBeGreaterThan(0);
  });
});
