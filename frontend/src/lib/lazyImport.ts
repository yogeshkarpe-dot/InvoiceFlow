import * as React from "react";

const RETRY_DELAY_MS = 150;

/**
 * Wraps React.lazy dynamic module imports with a single bounded retry on transient
 * chunk-fetch errors before propagating failures to a surrounding ErrorBoundary.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      return await importer();
    } catch (firstError) {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, RETRY_DELAY_MS);
      });
      try {
        return await importer();
      } catch {
        throw firstError;
      }
    }
  });
}
