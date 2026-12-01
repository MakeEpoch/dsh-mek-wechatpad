/**
 * Deduplicates inbound pushes and repeated sync messages; keyed by message id with a
 * time-bound window so memory cannot grow without bound.
 */
export class DedupeWindow {
  #seen = new Map();
  #limit;
  #ttlMs;

  constructor({ limit = 1000, ttlMs = 300_000 } = {}) {
    this.#limit = limit;
    this.#ttlMs = ttlMs;
  }

  /** @returns {boolean} true when this id was already accepted. */
  duplicate(key) {
    if (!key) return false;
    const now = Date.now();
    const seenAt = this.#seen.get(key);
    this.#prune(now);
    if (seenAt !== undefined && now - seenAt < this.#ttlMs) return true;
    this.#seen.set(key, now);
    if (this.#seen.size > this.#limit) {
      const oldest = this.#seen.keys().next().value;
      if (oldest !== undefined) this.#seen.delete(oldest);
    }
    return false;
  }

  #prune(now) {
    for (const [key, at] of this.#seen) {
      if (now - at < this.#ttlMs) break;
      this.#seen.delete(key);
    }
  }
}
