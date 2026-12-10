import * as React from "react";
import { Outlet, useLocation } from "react-router-dom";

import { FeatureErrorBoundary } from "@/components/feedback/ErrorBoundary";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { MobileNavDrawer } from "@/components/layout/MobileNavDrawer";
import { resolveRouteHeaderMetadata } from "@/components/layout/navigation-config";
import { SidebarNav } from "@/components/layout/SidebarNav";
import {
  ShellContext,
  type ShellHeaderMetadata,
} from "@/components/layout/shell-context";
import { TopContextBar } from "@/components/layout/TopContextBar";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/contexts/auth-context";
import { lazyWithRetry } from "@/lib/lazyImport";

const LazyUploadSampleModal = lazyWithRetry(() =>
  import("@/components/upload/UploadSampleModal").then((mod) => ({
    default: mod.UploadSampleModal,
  })),
);

interface PathScopedOverride {
  pathname: string;
  meta: ShellHeaderMetadata;
}

/**
 * Primary workspace shell shared across Demo and Authenticated routes (`S-01`, `S-02`, `S-04`, `S-05`, `A-05`).
 */
export function WorkspaceShellLayout() {
  const { mode, user } = useAuth();
  const location = useLocation();

  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = React.useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = React.useState(false);
  const [hasOpenedUpload, setHasOpenedUpload] = React.useState(false);
  const [headerOverride, setHeaderOverride] = React.useState<PathScopedOverride | null>(null);

  const defaultMeta = React.useMemo(
    () => resolveRouteHeaderMetadata(location.pathname),
    [location.pathname],
  );

  const defaultMetaRef = React.useRef(defaultMeta);
  const currentPathnameRef = React.useRef(location.pathname);
  React.useLayoutEffect(() => {
    defaultMetaRef.current = defaultMeta;
    currentPathnameRef.current = location.pathname;
  }, [defaultMeta, location.pathname]);

  const effectiveMeta =
    headerOverride && headerOverride.pathname === location.pathname
      ? headerOverride.meta
      : defaultMeta;

  const setHeaderMeta = React.useCallback(
    (updater: React.SetStateAction<ShellHeaderMetadata>) => {
      const pathname = currentPathnameRef.current;
      const fallback = defaultMetaRef.current;
      setHeaderOverride((prev) => {
        const base = prev && prev.pathname === pathname ? prev.meta : fallback;
        const next = typeof updater === "function" ? updater(base) : updater;
        return { pathname, meta: next };
      });
    },
    [],
  );

  const openUploadDialog = React.useCallback(() => {
    setHasOpenedUpload(true);
    setUploadDialogOpen(true);
  }, []);

  const shellContextValue = React.useMemo(
    () => ({
      headerMeta: effectiveMeta,
      setHeaderMeta,
      openUploadDialog,
    }),
    [effectiveMeta, setHeaderMeta, openUploadDialog],
  );

  return (
    <ShellContext.Provider value={shellContextValue}>
      <div className="flex min-h-screen bg-bg-canvas text-text-primary">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-sm)] focus:bg-brand-primary focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-text-inverse"
        >
          Skip to main content
        </a>

        {/* Fixed Desktop Sidebar (>= 1024px) */}
        <div className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:shrink-0">
          <SidebarNav
            mode={mode}
            user={user}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          />
        </div>

        {/* Mobile / Tablet Accessible Slide-Over Drawer (< 1024px) */}
        <MobileNavDrawer
          open={mobileDrawerOpen}
          onOpenChange={setMobileDrawerOpen}
          onOpenUploadPlaceholder={openUploadDialog}
        />

        {/* Main Viewport Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <TopContextBar
            headerMeta={effectiveMeta}
            onOpenMobileMenu={() => setMobileDrawerOpen(true)}
            onOpenUploadPlaceholder={openUploadDialog}
          />

          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 bg-bg-canvas px-4 py-5 pb-20 outline-none sm:px-6 lg:py-6 lg:pb-8"
          >
            <div className="mx-auto w-full max-w-[1280px]">
              <FeatureErrorBoundary resetKey={location.pathname}>
                <React.Suspense
                  fallback={
                    <div
                      role="status"
                      aria-live="polite"
                      aria-label="Loading workspace page"
                      className="flex min-h-[45vh] flex-col items-center justify-center gap-3 py-12"
                    >
                      <Spinner size="lg" label="Loading workspace page" />
                      <p className="text-[13px] text-text-secondary">Loading workspace view...</p>
                    </div>
                  }
                >
                  <Outlet />
                </React.Suspense>
              </FeatureErrorBoundary>
            </div>
          </main>
        </div>

        {/* Mobile Bottom Tab Bar (< 768px, Figma R-04) */}
        <MobileBottomNav onOpenUploadPlaceholder={openUploadDialog} />

        {/* Step 7.6 Lazy-loaded Invoice Upload & Synthetic Sample Modal (S-03 / S-03b) */}
        {hasOpenedUpload && (
          <FeatureErrorBoundary
            title="Upload dialog unavailable"
            message="Could not initialize the invoice upload modal. Try again cleanly."
            errorCode="UPLOAD_MODAL_ERROR"
            resetKey={uploadDialogOpen ? "open" : "closed"}
          >
            <React.Suspense fallback={
              uploadDialogOpen ? (
                <div role="status" className="fixed right-4 bottom-20 z-40 flex items-center gap-2 rounded-[var(--radius-sm)] border border-border-default bg-bg-surface p-3 text-sm shadow-[var(--shadow-card)]">
                  <Spinner size="sm" label="Loading upload dialog" />
                  Loading upload dialog...
                </div>
              ) : null
            }>
              <LazyUploadSampleModal
                open={uploadDialogOpen}
                onOpenChange={setUploadDialogOpen}
              />
            </React.Suspense>
          </FeatureErrorBoundary>
        )}
      </div>
    </ShellContext.Provider>
  );
}
