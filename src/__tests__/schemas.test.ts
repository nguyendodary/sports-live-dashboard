import { describe, it, expect } from "vitest";
import {
  createMatchSchema,
  updateMatchSchema,
  createCommentarySchema,
  matchIdParamSchema,
  matchStatusEnum,
} from "../validation/schemas";

// ==========================================================================
// matchStatusEnum
// ==========================================================================
describe("matchStatusEnum", () => {
  it("accepts 'live'", () => {
    expect(matchStatusEnum.parse("live")).toBe("live");
  });

  it("accepts 'finished'", () => {
    expect(matchStatusEnum.parse("finished")).toBe("finished");
  });

  it("rejects invalid status", () => {
    expect(() => matchStatusEnum.parse("paused")).toThrow();
    expect(() => matchStatusEnum.parse("")).toThrow();
    expect(() => matchStatusEnum.parse("LIVE")).toThrow();
  });
});

// ==========================================================================
// createMatchSchema
// ==========================================================================
describe("createMatchSchema", () => {
  const validMatch = {
    homeTeam: "Liverpool FC",
    awayTeam: "Chelsea FC",
  };

  it("accepts a valid match with defaults", () => {
    const result = createMatchSchema.parse(validMatch);
    expect(result.score).toBe("0 - 0");
    expect(result.status).toBe("live");
    expect(result.homeTeam).toBe("Liverpool FC");
    expect(result.awayTeam).toBe("Chelsea FC");
  });

  it("accepts a valid match with custom score and status", () => {
    const result = createMatchSchema.parse({
      ...validMatch,
      score: "3 - 1",
      status: "finished",
    });
    expect(result.score).toBe("3 - 1");
    expect(result.status).toBe("finished");
  });

  it("rejects empty homeTeam", () => {
    expect(() =>
      createMatchSchema.parse({ ...validMatch, homeTeam: "" })
    ).toThrow();
  });

  it("rejects empty awayTeam", () => {
    expect(() =>
      createMatchSchema.parse({ ...validMatch, awayTeam: "" })
    ).toThrow();
  });

  it("rejects missing homeTeam", () => {
    expect(() =>
      createMatchSchema.parse({ awayTeam: "Chelsea FC" })
    ).toThrow();
  });

  it("rejects missing awayTeam", () => {
    expect(() =>
      createMatchSchema.parse({ homeTeam: "Liverpool FC" })
    ).toThrow();
  });

  it("rejects homeTeam longer than 100 chars", () => {
    expect(() =>
      createMatchSchema.parse({ ...validMatch, homeTeam: "A".repeat(101) })
    ).toThrow();
  });

  it("rejects invalid status", () => {
    expect(() =>
      createMatchSchema.parse({ ...validMatch, status: "invalid" })
    ).toThrow();
  });

  it("rejects score longer than 20 chars", () => {
    expect(() =>
      createMatchSchema.parse({ ...validMatch, score: "A".repeat(21) })
    ).toThrow();
  });
});

// ==========================================================================
// updateMatchSchema (partial)
// ==========================================================================
describe("updateMatchSchema", () => {
  it("accepts partial update with only score", () => {
    const result = updateMatchSchema.parse({ score: "2 - 1" });
    expect(result.score).toBe("2 - 1");
  });

  it("accepts partial update with only status", () => {
    const result = updateMatchSchema.parse({ status: "finished" });
    expect(result.status).toBe("finished");
  });

  it("accepts empty object (no fields to update)", () => {
    const result = updateMatchSchema.parse({});
    expect(result).toEqual({});
  });

  it("rejects invalid status in partial update", () => {
    expect(() => updateMatchSchema.parse({ status: "unknown" })).toThrow();
  });
});

// ==========================================================================
// createCommentarySchema
// ==========================================================================
describe("createCommentarySchema", () => {
  it("accepts valid commentary", () => {
    const result = createCommentarySchema.parse({
      content: "What a goal! Incredible shot from outside the box!",
    });
    expect(result.content).toBe("What a goal! Incredible shot from outside the box!");
  });

  it("accepts single character content", () => {
    const result = createCommentarySchema.parse({ content: "G" });
    expect(result.content).toBe("G");
  });

  it("accepts content at exactly 2000 characters", () => {
    const content = "A".repeat(2000);
    const result = createCommentarySchema.parse({ content });
    expect(result.content.length).toBe(2000);
  });

  it("rejects empty content", () => {
    expect(() => createCommentarySchema.parse({ content: "" })).toThrow();
  });

  it("rejects missing content", () => {
    expect(() => createCommentarySchema.parse({})).toThrow();
  });

  it("rejects content longer than 2000 chars", () => {
    expect(() =>
      createCommentarySchema.parse({ content: "A".repeat(2001) })
    ).toThrow();
  });

  it("rejects non-string content", () => {
    expect(() => createCommentarySchema.parse({ content: 123 })).toThrow();
  });
});

// ==========================================================================
// matchIdParamSchema
// ==========================================================================
describe("matchIdParamSchema", () => {
  it("parses numeric string to number", () => {
    const result = matchIdParamSchema.parse({ id: "42" });
    expect(result.id).toBe(42);
  });

  it("parses '1' correctly", () => {
    const result = matchIdParamSchema.parse({ id: "1" });
    expect(result.id).toBe(1);
  });

  it("rejects non-numeric id", () => {
    expect(() => matchIdParamSchema.parse({ id: "abc" })).toThrow();
  });

  it("rejects negative number", () => {
    expect(() => matchIdParamSchema.parse({ id: "-5" })).toThrow();
  });

  it("rejects decimal number", () => {
    expect(() => matchIdParamSchema.parse({ id: "3.14" })).toThrow();
  });

  it("rejects empty string", () => {
    expect(() => matchIdParamSchema.parse({ id: "" })).toThrow();
  });

  it("rejects missing id", () => {
    expect(() => matchIdParamSchema.parse({})).toThrow();
  });
});
