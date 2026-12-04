const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 60;

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export class RateLimiter {
  private readonly store = new Map<string, RateLimitEntry>();
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private lastSweep = Date.now();

  constructor(
    maxRequests = DEFAULT_MAX_REQUESTS,
    windowMs = DEFAULT_WINDOW_MS
  ) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(ip: string, now = Date.now()): {
    allowed: boolean;
    retryAfterSeconds: number;
    remaining: number;
  } {
    if (now - this.lastSweep > this.windowMs * 2) {
      for (const [key, entry] of this.store.entries()) {
        if (entry.resetAt <= now) {
          this.store.delete(key);
        }
      }
      this.lastSweep = now;
    }

    const existing = this.store.get(ip);
    if (!existing || existing.resetAt <= now) {
      this.store.set(ip, { count: 1, resetAt: now + this.windowMs });
      return {
        allowed: true,
        retryAfterSeconds: 0,
        remaining: this.maxRequests - 1,
      };
    }

    if (existing.count >= this.maxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000)
      );
      return {
        allowed: false,
        retryAfterSeconds,
        remaining: 0,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: Math.max(0, this.maxRequests - existing.count),
    };
  }

  reset(): void {
    this.store.clear();
  }
}

export const securityRateLimiter = new RateLimiter();
