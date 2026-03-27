import type { Request, Response, NextFunction } from "express";

/**
 * Simple in-memory sliding-window rate limiter.
 * Tracks requests per IP within a rolling time window.
 */
interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

// Periodically purge expired entries to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (now > entry.resetAt) store.delete(key);
  }
}, 60_000);

export function rateLimiter(opts: { windowMs: number; max: number }) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();

    let entry = store.get(ip);

    if (!entry || now > entry.resetAt) {
      entry = { count: 1, resetAt: now + opts.windowMs };
      store.set(ip, entry);
      next();
      return;
    }

    entry.count++;

    if (entry.count > opts.max) {
      res.status(429).json({
        error: "Too Many Requests",
        retryAfterMs: entry.resetAt - now,
      });
      return;
    }

    next();
  };
}
