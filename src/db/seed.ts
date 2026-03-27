/**
 * seed.ts — Premier League matchday data.
 *
 * Inserts 8 realistic fixtures with minute-by-minute commentary
 * for performance / load testing of the broadcast pipeline.
 *
 * Usage:  npm run seed
 */
import { db } from "./index";
import { matches, commentaries } from "./schema";

// ---------------------------------------------------------------------------
// 2024-25 Premier League matchday fixtures
// ---------------------------------------------------------------------------
const FIXTURES = [
  { home: "Arsenal",       away: "Man City",      score: "2 - 2", status: "live"     },
  { home: "Liverpool",     away: "Chelsea",       score: "3 - 1", status: "live"     },
  { home: "Man United",    away: "Tottenham",     score: "1 - 0", status: "live"     },
  { home: "Aston Villa",   away: "Newcastle",     score: "2 - 1", status: "live"     },
  { home: "Brighton",      away: "West Ham",      score: "0 - 0", status: "live"     },
  { home: "Brentford",     away: "Wolves",        score: "1 - 2", status: "finished" },
  { home: "Fulham",        away: "Crystal Palace",score: "2 - 0", status: "finished" },
  { home: "Everton",       away: "Nottm Forest",  score: "1 - 1", status: "finished" },
];

// ---------------------------------------------------------------------------
// Realistic minute-by-minute commentary snippets
// ---------------------------------------------------------------------------
const EVENTS: string[] = [
  // ── Kick-off & early ──
  "And we're underway! The referee blows the whistle to start.",
  "Bright start from the home side, pressing high up the pitch.",
  "Early possession for the visitors, looking to settle into a rhythm.",
  "The crowd is in full voice — electric atmosphere inside the stadium.",
  "Patient build-up from the back, working it through midfield.",

  // ── Chances & shots ──
  "What a chance! The striker's header goes just wide of the far post.",
  "Long-range effort — the goalkeeper tips it over the bar! Great save!",
  "Cut-back from the byline, shot is blocked on the line! Incredible defending.",
  "Free kick on the edge of the area... hits the wall! Reclaimed and cleared.",
  "One-on-one with the keeper... he pulls off a fantastic save with his legs!",
  "The ball falls to the edge of the box — volleyed effort flies over.",
  "Low cross into the six-yard box, just ahead of the arriving attacker.",
  "Corner kick swung in, headed goalwards but straight at the keeper.",
  "Quick counter-attack — three on two! The final ball is just overhit.",
  "The midfielder drives forward and lets fly from 25 yards — just wide!",

  // ── Goals ──
  "GOOOAAL! A towering header from the corner — the net bulges!",
  "GOAL! Brilliant team move, the cut-back is tapped in from close range!",
  "GOAL! The keeper got a hand to it but couldn't keep it out! What a strike!",
  "GOAL from the penalty spot! Cool as you like, sent the keeper the wrong way.",
  "GOAL! A thunderbolt from outside the box — unstoppable!",
  "GOAL! Defensive error punished — the striker pounces and finishes clinically.",

  // ── Cards & fouls ──
  "Yellow card for a late challenge in midfield. Reckless, but not malicious.",
  "The referee has a word after a cynical foul to break up the attack.",
  "Free kick awarded — the defender was too aggressive with his arm.",
  "Booking for time-wasting. The referee is keeping a close eye now.",
  "That's a dangerous tackle — VAR is taking a look. Yellow card shown.",

  // ── Tactical ──
  "Substitution being made — fresh legs in midfield for the final push.",
  "The manager is switching to a back three — pushing for the win.",
  "Tactical foul to stop the counter. Smart, but risky with a yellow already.",
  "Formation change to 4-3-3 now, more attacking intent from the home side.",
  "Double substitution — the manager is shaking things up.",

  // ── Set pieces ──
  "Dangerous free kick position, right on the edge of the D.",
  "Short corner routine — worked to the edge of the box, shot blocked.",
  "Long throw into the box causes chaos — eventually scrambled clear.",
  "The keeper comes and punches clear under heavy pressure.",
  "Free kick delivery is over everyone and goes out for a goal kick.",

  // ── Second half / late ──
  "Second half is underway. Can the trailing side find an equaliser?",
  "The clock is ticking down — time running out for a comeback.",
  "Five minutes of added time shown. The home fans are urging their team on.",
  "Last-ditch tackle! That was goal-saving — the striker was through on goal.",
  "Final whistle! What a match — the fans are on their feet.",

  // ── VAR / reviews ──
  "VAR check underway for a potential handball in the box... play on.",
  "The linesman's flag goes up — offside by the narrowest of margins.",
  "Penalty appeal waved away — the referee says no, minimal contact.",
  "Goal disallowed! VAR shows the attacker was just offside in the build-up.",

  // ── Atmosphere ──
  "The noise inside the stadium is deafening — what an atmosphere!",
  "You can hear the away fans singing their hearts out from here.",
  "The tension is palpable — every pass is met with gasps from the crowd.",
  "Roars of frustration from the home supporters as another attack breaks down.",
];

/**
 * Pick a random element from an array.
 */
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function seed() {
  console.log("[SEED] Starting Premier League matchday seed...\n");

  // Clear existing data (order matters due to FK)
  console.log("[SEED] Clearing commentaries...");
  await db.delete(commentaries);
  console.log("[SEED] Clearing matches...");
  await db.delete(matches);

  // Insert fixtures
  console.log("[SEED] Inserting 8 fixtures...");
  const inserted = await db
    .insert(matches)
    .values(
      FIXTURES.map((f) => ({
        homeTeam: f.home,
        awayTeam: f.away,
        score: f.score,
        status: f.status,
      }))
    )
    .returning();

  console.log(
    `[SEED] Inserted ${inserted.length} matches (IDs: ${inserted.map((m) => m.id).join(", ")})\n`
  );

  // Insert 1200 commentaries in batches — spread across all matches
  const TOTAL = 1200;
  const BATCH = 200;
  const ids = inserted.map((m) => m.id);

  console.log(`[SEED] Generating ${TOTAL} commentary events...`);

  for (let off = 0; off < TOTAL; off += BATCH) {
    const batch = Array.from({ length: Math.min(BATCH, TOTAL - off) }, () => ({
      matchId: pick(ids),
      content: pick(EVENTS),
    }));
    await db.insert(commentaries).values(batch);
    console.log(`  batch ${off / BATCH + 1}/6 — ${Math.min(off + BATCH, TOTAL)}/${TOTAL}`);
  }

  console.log(`\n[SEED] Done — ${inserted.length} matches, ${TOTAL} commentaries.`);
  process.exit(0);
}

seed().catch((err) => {
  console.error("[SEED] Error:", err);
  process.exit(1);
});
