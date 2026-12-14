import * as React from "react";
import { useLocation, useNavigate } from "react-router-dom";

const WORKSPACE_CHANGE = "invoiceflow:workspace-change";
export function requestWorkspaceChange(action: () => void) {
  const event = new CustomEvent(WORKSPACE_CHANGE, { cancelable: true, detail: { action } });
  if (window.dispatchEvent(event)) action();
}

export interface UnsavedNavigationGuardResult {
  dialogOpen: boolean;
  confirmLeave: () => void;
  cancelLeave: () => void;
  requestNavigate: (to: string) => void;
}

/**
 * Protects unsaved Invoice Review Workbench edits cleanly across browser refresh/close
 * (`beforeunload`), internal `<Link>` anchor clicks, imperative navigation, and Back/Forward
 * navigation without requiring React Router data-router-only `useBlocker`.
 */
export function useUnsavedNavigationGuard(
  isDirty: boolean,
): UnsavedNavigationGuardResult {
  const location = useLocation();
  const navigate = useNavigate();

  const [pendingTarget, setPendingTarget] = React.useState<string | number | null>(null);
  const allowNextNavigationRef = React.useRef(false);
  const pendingAction = React.useRef<(() => void) | null>(null);

  const currentFullPath = `${location.pathname}${location.search}${location.hash}`;

  React.useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (allowNextNavigationRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const handleWorkspaceChange = (event: Event) => {
      event.preventDefault();
      pendingAction.current = (event as CustomEvent<{ action: () => void }>).detail.action;
      setPendingTarget(currentFullPath);
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener(WORKSPACE_CHANGE, handleWorkspaceChange);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener(WORKSPACE_CHANGE, handleWorkspaceChange);
    };
  }, [isDirty, currentFullPath]);

  React.useEffect(() => {
    if (!isDirty) return;

    const handleDocumentClick = (event: MouseEvent) => {
      if (allowNextNavigationRef.current) return;
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href") ?? "";
      if (
        !rawHref ||
        rawHref.startsWith("blob:") ||
        rawHref.startsWith("data:") ||
        rawHref.startsWith("mailto:")
      ) {
        return;
      }

      let parsed: URL;
      try {
        parsed = new URL(anchor.href, window.location.origin);
      } catch {
        return;
      }
      if (parsed.origin !== window.location.origin) {
        return;
      }

      const nextPath = `${parsed.pathname}${parsed.search}${parsed.hash}`;
      if (nextPath === currentFullPath) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      setPendingTarget(nextPath);
    };

    const handlePopState = () => {
      if (allowNextNavigationRef.current) return;
      // Restore URL until user confirms leaving via the accessible dialog.
      window.history.pushState(null, "", currentFullPath);
      setPendingTarget(-1);
    };

    document.addEventListener("click", handleDocumentClick, { capture: true });
    window.addEventListener("popstate", handlePopState);
    return () => {
      document.removeEventListener("click", handleDocumentClick, { capture: true });
      window.removeEventListener("popstate", handlePopState);
    };
  }, [currentFullPath, isDirty]);

  const confirmLeave = React.useCallback(() => {
    const target = pendingTarget;
    const action = pendingAction.current;
    pendingAction.current = null;
    setPendingTarget(null);
    allowNextNavigationRef.current = true;
    queueMicrotask(() => {
      allowNextNavigationRef.current = false;
    });
    if (action) { action(); return; }
    if (typeof target === "number") {
      navigate(target);
      return;
    }
    if (typeof target === "string") {
      navigate(target);
    }
  }, [navigate, pendingTarget]);

  const cancelLeave = React.useCallback(() => {
    pendingAction.current = null;
    setPendingTarget(null);
  }, []);

  const requestNavigate = React.useCallback(
    (to: string) => {
      if (!isDirty || to === currentFullPath) {
        navigate(to);
        return;
      }
      setPendingTarget(to);
    },
    [currentFullPath, isDirty, navigate],
  );

  return {
    dialogOpen: pendingTarget !== null,
    confirmLeave,
    cancelLeave,
    requestNavigate,
  };
}
