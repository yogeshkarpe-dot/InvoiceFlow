/**
 * Ephemeral, bounded in-memory File reference map (`invoice_id -> File`).
 * Exists strictly in JS memory for immediate post-upload visual preview (`GAP-05`)
 * without ever writing private invoice binaries to localStorage or sessionStorage.
 * Cleared automatically on sign-out, session expiration, or user account switch.
 */

const MAX_CACHED_FILES = 10;

class SessionFileCacheStore {
  private readonly files = new Map<string, File>();

  set(invoiceId: string, file: File): void {
    if (this.files.has(invoiceId)) {
      this.files.delete(invoiceId);
    } else if (this.files.size >= MAX_CACHED_FILES) {
      const oldestKey = this.files.keys().next().value;
      if (oldestKey !== undefined) {
        this.files.delete(oldestKey);
      }
    }
    this.files.set(invoiceId, file);
  }

  get(invoiceId: string): File | null {
    return this.files.get(invoiceId) ?? null;
  }

  delete(invoiceId: string): void {
    this.files.delete(invoiceId);
  }

  clear(): void {
    this.files.clear();
  }

  get size(): number {
    return this.files.size;
  }
}

export const sessionFileCache = new SessionFileCacheStore();
