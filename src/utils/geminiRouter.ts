export type GeminiTextModel = 'gemini-4-hydrogen' | 'gemini-helium' | 'gemini-3.5-flash-lite';

export interface RouterClock {
  now: () => number;
}

export interface RouterOptions {
  /** Max requests allowed to gemini-4-hydrogen within windowMs before overflowing to flash-lite. */
  hydrogenRpmLimit?: number;
  /** Sliding rate-limit window in milliseconds (default 60_000). */
  windowMs?: number;
  /** Default cooldown in ms when a 429 error has no explicit retry-in duration. */
  defaultCooldownMs?: number;
  clock?: RouterClock;
}

export function isRateLimitError(err: unknown): boolean {
  if (!err) return false;
  const anyErr = err as { status?: number; code?: number; message?: string };
  if (anyErr.status === 429 || anyErr.code === 429) return true;
  const msg = String(anyErr.message ?? err).toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('rate limit') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota')
  );
}

export function isTransientError(err: unknown): boolean {
  if (isRateLimitError(err)) return true;
  const anyErr = err as { status?: number; message?: string };
  if (anyErr.status === 500 || anyErr.status === 502 || anyErr.status === 503 || anyErr.status === 504) {
    return true;
  }
  const msg = String(anyErr?.message ?? err).toLowerCase();
  return (
    msg.includes('unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('timeout') ||
    msg.includes('econnreset')
  );
}

export function parseRetryAfterMs(err: unknown, defaultMs = 60_000): number {
  const msg = typeof err === 'string' ? err : String((err as { message?: string })?.message ?? err ?? '');
  // Matches patterns like "Please retry in 40s" or "retry in 1.5s" or "retry in 2m"
  const secMatch = msg.match(/retry\s+in\s+(\d+(?:\.\d+)?)\s*s\b/i);
  if (secMatch) {
    const ms = Math.ceil(Number(secMatch[1]) * 1000) + 1000;
    return Math.min(Math.max(ms, 5_000), 180_000);
  }
  const minMatch = msg.match(/retry\s+in\s+(\d+(?:\.\d+)?)\s*m\b/i);
  if (minMatch) {
    const ms = Math.ceil(Number(minMatch[1]) * 60_000) + 1000;
    return Math.min(Math.max(ms, 10_000), 180_000);
  }
  return defaultMs;
}

export class GeminiModelRouter {
  private readonly hydrogenRpmLimit: number;
  private readonly windowMs: number;
  private readonly defaultCooldownMs: number;
  private readonly clock: RouterClock;

  private readonly timestamps: Record<GeminiTextModel, number[]> = {
    'gemini-4-hydrogen': [],
    'gemini-helium': [],
    'gemini-3.5-flash-lite': [],
  };

  private readonly cooldownUntil: Record<GeminiTextModel, number> = {
    'gemini-4-hydrogen': 0,
    'gemini-helium': 0,
    'gemini-3.5-flash-lite': 0,
  };

  constructor(options: RouterOptions = {}) {
    // Free tier is 5 RPM on gemini-4-hydrogen; soft-cap at 4 so bursts leave headroom and overflow cleanly.
    this.hydrogenRpmLimit = options.hydrogenRpmLimit ?? 4;
    this.windowMs = options.windowMs ?? 60_000;
    this.defaultCooldownMs = options.defaultCooldownMs ?? 60_000;
    this.clock = options.clock ?? { now: () => Date.now() };
  }

  private pruneWindow(model: GeminiTextModel, now: number) {
    const cutoff = now - this.windowMs;
    this.timestamps[model] = this.timestamps[model].filter((t) => t > cutoff);
  }

  public isModelAvailable(model: GeminiTextModel): boolean {
    const now = this.clock.now();
    if (now < this.cooldownUntil[model]) {
      return false;
    }
    this.pruneWindow(model, now);
    if (model === 'gemini-4-hydrogen') {
      return this.timestamps[model].length < this.hydrogenRpmLimit;
    }
    return true;
  }

  public getRemainingCooldownMs(model: GeminiTextModel): number {
    return Math.max(0, this.cooldownUntil[model] - this.clock.now());
  }

  public recordAttempt(model: GeminiTextModel) {
    const now = this.clock.now();
    this.pruneWindow(model, now);
    this.timestamps[model].push(now);
  }

  public recordRateLimit(model: GeminiTextModel, err: unknown) {
    const now = this.clock.now();
    const waitMs = parseRetryAfterMs(err, this.defaultCooldownMs);
    this.cooldownUntil[model] = Math.max(this.cooldownUntil[model], now + waitMs);
  }

  /**
   * Returns ordered candidate models to attempt for a request.
   * For multi-head parallel runs (`slotIndex > 0`), secondary heads prefer `gemini-3.5-flash-lite`
   * so a 4-head swarm only consumes 1 request from the 5 RPM `gemini-4-hydrogen` quota.
   */
  public selectModels(options?: { slotIndex?: number; preferredModel?: GeminiTextModel }): GeminiTextModel[] {
    const slotIndex = options?.slotIndex ?? 0;

    if (options?.preferredModel === 'gemini-helium') {
      if (this.isModelAvailable('gemini-helium')) {
        return ['gemini-helium', 'gemini-3.5-flash-lite'];
      }
      return ['gemini-3.5-flash-lite'];
    }

    if (slotIndex > 0) {
      // Secondary parallel heads route directly to high-throughput flash-lite to avoid 4x 429 spikes
      return ['gemini-3.5-flash-lite'];
    }

    if (this.isModelAvailable('gemini-4-hydrogen')) {
      return ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];
    }

    return ['gemini-3.5-flash-lite'];
  }
}
