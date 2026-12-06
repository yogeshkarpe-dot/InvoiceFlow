/**
 * Lightweight deterministic in-memory cache partitioned by workspace scope ("user" vs "demo").
 * Guarantees complete eviction of private user-scoped data on logout, session expiry, or user switch.
 */

type CacheListener = () => void;

class WorkspaceCacheStore {
  private readonly store = new Map<string, unknown>();
  private readonly listeners = new Set<CacheListener>();

  get<T>(key: string): T | undefined {
    return this.store.get(key) as T | undefined;
  }

  set<T>(key: string, value: T): void {
    this.store.set(key, value);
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
