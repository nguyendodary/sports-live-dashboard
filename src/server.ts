import http from "http";
import { app } from "./app";
import { createWss } from "./websocket";

const server = http.createServer(app);
const { wss, broadcast } = createWss(server);

// Start only when run directly (not when imported by tests)
if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;

  server.listen(PORT, () => {
    console.log(`\n  Sports Dashboard running at http://localhost:${PORT}`);
    console.log(`  WebSocket ready on ws://localhost:${PORT}\n`);
  });

  process.on("SIGTERM", () => {
    console.log("[SERVER] SIGTERM received — shutting down");
    wss.clients.forEach((c) => c.close());
    server.close(() => process.exit(0));
  });
}

export { app, server, wss, broadcast };
