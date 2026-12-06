import * as React from "react";

interface ObjectUrlEntry {
  source: File | Blob;
  url: string;
}

/**
 * Manages a browser Object URL cleanly for temporary in-session file previews
 * and revokes it automatically on replacement or unmount to prevent memory leaks.
 */
export function useObjectUrl(file: File | Blob | null | undefined): string | null {
  const [entry, setEntry] = React.useState<ObjectUrlEntry | null>(null);

  React.useEffect(() => {
    if (
      !file ||
      typeof URL === "undefined" ||
      typeof URL.createObjectURL !== "function"
    ) {
      return;
    }

    let cancelled = false;
    const created = URL.createObjectURL(file);

    queueMicrotask(() => {
      if (!cancelled) {
        setEntry({ source: file, url: created });
      }
    });

    return () => {
      cancelled = true;
      if (typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(created);
      }
    };
  }, [file]);

  if (!file || entry?.source !== file) {
    return null;
  }
  return entry.url;
}
