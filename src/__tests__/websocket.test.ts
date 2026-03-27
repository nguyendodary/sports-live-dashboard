import { describe, it, expect, beforeAll, afterAll } from "vitest";
import WebSocket from "ws";
import request from "supertest";
import { app, server, wss } from "../server";

// ---------------------------------------------------------------------------
// WebSocket integration tests — connection lifecycle, message handling,
// and broadcast delivery when a commentary is posted via REST.
// ---------------------------------------------------------------------------

let testMatchId: number;

/** Return a WebSocket URL bound to the test server's port. */
function wsUrl(): string {
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("Server not listening");
  return `ws://localhost:${addr.port}`;
}

/**
 * Create a WebSocket client with a message listener attached immediately
 * (before 'open' fires) so no early messages are lost.
 */
function createClient(): Promise<{ ws: WebSocket; nextMessage: () => Promise<any> }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl());
    const queue: any[] = [];
    let resolver: ((value: any) => void) | null = null;

    ws.on("message", (data) => {
      const parsed = JSON.parse(data.toString());
      if (resolver) {
        const r = resolver;
        resolver = null;
        r(parsed);
      } else {
        queue.push(parsed);
      }
    });

    ws.on("open", () => {
      resolve({
        ws,
        nextMessage: () =>
          new Promise<any>((res) => {
            if (queue.length > 0) {
              res(queue.shift());
            } else {
              resolver = res;
            }
          }),
      });
    });

    ws.on("error", reject);
    setTimeout(() => reject(new Error("Connection timeout")), 5000);
  });
}

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const res = await request(app).get("/matches");
  testMatchId = res.body[0].id;
});

afterAll(async () => {
  wss.clients.forEach((c) => c.close());
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

// ==========================================================================
// Connection lifecycle
// ==========================================================================
describe("WebSocket connection", () => {
  it("accepts a client and sends a welcome message", async () => {
    const { ws, nextMessage } = await createClient();
    const msg = await nextMessage();
    expect(msg.type).toBe("connected");
    expect(msg.message).toContain("Welcome");
    ws.close();
  });

  it("increments client count on connect", async () => {
    await new Promise((r) => setTimeout(r, 200));
    const before = wss.clients.size;
    const { ws } = await createClient();
    expect(wss.clients.size).toBe(before + 1);
    ws.close();
  });

  it("decrements client count on disconnect", async () => {
    await new Promise((r) => setTimeout(r, 200));
    const { ws } = await createClient();
    await new Promise((r) => setTimeout(r, 100));
    const during = wss.clients.size;

    ws.close();
    await new Promise((r) => setTimeout(r, 200));
    expect(wss.clients.size).toBe(during - 1);
  });
});

// ==========================================================================
// Message handling
// ==========================================================================
describe("WebSocket message handling", () => {
  it("acknowledges valid JSON messages", async () => {
    const { ws, nextMessage } = await createClient();
    await nextMessage();

    ws.send(JSON.stringify({ action: "ping", data: 42 }));
    const ack = await nextMessage();
    expect(ack.type).toBe("ack");
    expect(ack.received.action).toBe("ping");
    ws.close();
  });

  it("sends error response for malformed JSON", async () => {
    const { ws, nextMessage } = await createClient();
    await nextMessage();

    ws.send("this is not json {{{");
    const err = await nextMessage();
    expect(err.type).toBe("error");
    expect(err.message).toContain("Invalid");
    ws.close();
  });

  it("handles multiple rapid messages without crashing", async () => {
    const { ws, nextMessage } = await createClient();
    await nextMessage();

    for (let i = 0; i < 20; i++) {
      ws.send(JSON.stringify({ seq: i }));
    }

    const acks: any[] = [];
    for (let i = 0; i < 20; i++) {
      const msg = await nextMessage();
      if (msg.type === "ack") acks.push(msg);
    }

    expect(acks.length).toBe(20);
    ws.close();
  });
});

// ==========================================================================
// Broadcast delivery
// ==========================================================================
describe("WebSocket broadcast", () => {
  it("delivers commentary to all connected clients", async () => {
    const c1 = await createClient();
    const c2 = await createClient();
    const c3 = await createClient();

    await c1.nextMessage();
    await c2.nextMessage();
    await c3.nextMessage();

    const res = await request(app)
      .post(`/matches/${testMatchId}/commentary`)
      .send({ content: "Broadcast test — all clients should see this" });

    expect(res.status).toBe(201);

    const [msg1, msg2, msg3] = await Promise.all([
      c1.nextMessage(),
      c2.nextMessage(),
      c3.nextMessage(),
    ]);

    for (const msg of [msg1, msg2, msg3]) {
      expect(msg.type).toBe("commentary");
      expect(msg.data.content).toBe("Broadcast test — all clients should see this");
      expect(msg.data.match).toBeDefined();
      expect(msg.data.match.homeTeam).toBeDefined();
    }

    c1.ws.close();
    c2.ws.close();
    c3.ws.close();
  });

  it("does not crash when broadcasting after a client disconnects", async () => {
    const { ws, nextMessage } = await createClient();
    await nextMessage();

    ws.close();
    await new Promise((r) => setTimeout(r, 200));

    const res = await request(app)
      .post(`/matches/${testMatchId}/commentary`)
      .send({ content: "Safe broadcast after close" });

    expect(res.status).toBe(201);
  });

  it("broadcast includes match details in payload", async () => {
    const { ws, nextMessage } = await createClient();
    await nextMessage();

    await request(app)
      .post(`/matches/${testMatchId}/commentary`)
      .send({ content: "Match detail verification" });

    const msg = await nextMessage();
    expect(msg.data.match.id).toBe(testMatchId);
    expect(msg.data.match.homeTeam).toBeTruthy();
    expect(msg.data.match.awayTeam).toBeTruthy();

    ws.close();
  });
});
