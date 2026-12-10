/**
 * Lightweight bounded insertion-order cache partitioned by workspace scope ("user" vs "demo").
 * Guarantees complete eviction of private user-scoped data on logout, session expiry, or user switch,
 * while preventing unbounded memory growth across long browser sessions.
 */

type CacheListener = () => void;

interface CacheEntry<T = unknown> {
  value: T;
  updatedAt: number;
}

const DEFAULT_MAX_ENTRIES = 60;

class WorkspaceCacheStore {
  private readonly store = new Map<string, CacheEntry>();
  private readonly listeners = new Set<CacheListener>();
  private readonly maxEntries: number;

  constructor(maxEntries = DEFAULT_MAX_ENTRIES) {
    this.maxEntries = maxEntries;
  }

  get<T>(key: string): T | undefined {
    return this.store.get(key)?.value as T | undefined;
  }

  getUpdatedAt(key: string): number | null {
    return this.store.get(key)?.updatedAt ?? null;
  }

  isFresh(key: string, maxAgeMs: number): boolean {
    const entry = this.store.get(key);
    if (!entry) return false;
    return Date.now() - entry.updatedAt <= maxAgeMs;
  }

  set<T>(key: string, value: T): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    }
    this.store.set(key, { value, updatedAt: Date.now() });

    while (this.store.size > this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }

    this.notify();
  }

  has(key: string): boolean {
    return this.store.has(key);
  }

  delete(key: string): void {
    if (this.store.delete(key)) {
      this.notify();
    }
  }

  invalidatePrefix(prefix: string): void {
    let changed = false;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        changed = true;
      }
    }
    if (changed) {
      this.notify();
    }
  }

  clearUserCaches(): void {
    this.invalidatePrefix("user:");
  }

  clearAll(): void {
    if (this.store.size === 0) return;
    this.store.clear();
    this.notify();
  }

  keys(): string[] {
    return Array.from(this.store.keys());
  }

  subscribe(listener: CacheListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener());
  }
}

export const workspaceCache = new WorkspaceCacheStore();
