import http from "http";
import { WebSocketServer, WebSocket } from "ws";

// Mutable reference — set after createWss() is called.
// This avoids circular dependency: app.ts can import this at module level
// and it will be a working function by the time any route handler executes.
let _broadcast: (message: string) => void = () => {
  console.warn("[WS] broadcast called before server initialized");
};

export function broadcast(message: string): void {
  _broadcast(message);
}

export function createWss(server: http.Server) {
  const wss = new WebSocketServer({ server });

  /**
   * Broadcast a message to every OPEN client.
   *
   * We check readyState === WebSocket.OPEN (1) to skip sockets in
   * CLOSING (2) or CLOSED (3) state — writing to those would throw
   * and could crash the process if unhandled.
   *
   * Each send is individually try-caught so one broken client never
   * blocks delivery to the rest.
   */
  _broadcast = (message: string): void => {
    wss.clients.forEach((client) => {
      try {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
        }
      } catch (err: any) {
        console.error("[WS] broadcast send error:", err.message);
      }
    });
  };

  // --- Connection handler ---------------------------------------------------
  wss.on("connection", (ws, req) => {
    const ip = req.socket.remoteAddress;
    console.log(`[WS] Client connected from ${ip} (total: ${wss.clients.size})`);

    try {
      ws.send(JSON.stringify({
        type: "connected",
        message: "Welcome to the Sports Dashboard",
      }));
    } catch (err: any) {
      console.error("[WS] welcome send error:", err.message);
    }

    /**
     * Incoming message handler — wrapped in try-catch so malformed
     * JSON or unexpected data never causes an uncaughtException.
     */
    ws.on("message", (raw) => {
      try {
        const data = JSON.parse(raw.toString());
        console.log("[WS] Received:", data);
        ws.send(JSON.stringify({ type: "ack", received: data }));
      } catch (err: any) {
        console.error("[WS] message handling error:", err.message);
        try {
          ws.send(JSON.stringify({ type: "error", message: "Invalid message format" }));
        } catch {
          /* socket likely dead — ignore */
        }
      }
    });

    ws.on("close", () => {
      console.log(`[WS] Client disconnected (remaining: ${wss.clients.size})`);
    });

    ws.on("error", (err) => {
      console.error("[WS] Socket error:", err.message);
    });
  });

  wss.on("error", (err) => {
    console.error("[WS] Server error:", err.message);
  });

  return { wss, broadcast: _broadcast };
}
