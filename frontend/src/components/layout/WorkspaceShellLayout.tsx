import * as React from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { UploadCloud } from "lucide-react";

import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { MobileNavDrawer } from "@/components/layout/MobileNavDrawer";
import { resolveRouteHeaderMetadata } from "@/components/layout/navigation-config";
import { SidebarNav } from "@/components/layout/SidebarNav";
import {
  ShellContext,
  type ShellHeaderMetadata,
} from "@/components/layout/shell-context";
import { TopContextBar } from "@/components/layout/TopContextBar";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/contexts/auth-context";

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
          onOpenUploadPlaceholder={() => setUploadDialogOpen(true)}
        />

        {/* Main Viewport Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <TopContextBar
            headerMeta={effectiveMeta}
            onOpenMobileMenu={() => setMobileDrawerOpen(true)}
            onOpenUploadPlaceholder={() => setUploadDialogOpen(true)}
          />

          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 bg-bg-canvas px-4 py-5 pb-20 outline-none sm:px-6 lg:py-6 lg:pb-8"
          >
            <div className="mx-auto w-full max-w-[1280px]">
              <Outlet />
            </div>
          </main>
        </div>

        {/* Mobile Bottom Tab Bar (< 768px, Figma R-04) */}
        <MobileBottomNav onOpenUploadPlaceholder={() => setUploadDialogOpen(true)} />

        {/* Honest Step 7.2 Placeholder Dialog for Invoice Upload / Try Sample Overlay (S-03) */}
        <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
          <DialogContent className="max-w-[500px]">
            <DialogHeader>
              <div className="mb-1 flex items-center gap-2">
                <Badge variant="outline" shape="square" className="font-mono-tabular">
                  S-03
                </Badge>
                <Badge variant="secondary">Planned Module</Badge>
              </div>
              <DialogTitle className="flex items-center gap-2">
                <UploadCloud className="size-5 text-brand-primary" aria-hidden="true" />
                <span>Invoice Upload &amp; Sample Intake</span>
              </DialogTitle>
              <DialogDescription>
                Interactive document upload and sample extraction will be built in an upcoming
                feature step. No extraction is triggered from this shell placeholder.
              </DialogDescription>
            </DialogHeader>

            <Alert variant={mode === "user" ? "info" : "advisory"}>
              <AlertTitle>
                {mode === "user"
                  ? "Authenticated Workspace Scope Active"
                  : "Public Demo Mode Scope Active"}
              </AlertTitle>
              <AlertDescription>
                {mode === "user"
                  ? "Signed-in workspaces upload PDF/PNG/JPEG invoices (<= 5 MB, <= 5 pages) strictly within user_id isolation."
                  : "Unauthenticated visitors preview synthetic demo samples via zero-cost fixture replay without calling Gemini API."}
              </AlertDescription>
            </Alert>

            <DialogFooter>
              {mode === "demo" && (
                <Button asChild variant="outline" onClick={() => setUploadDialogOpen(false)}>
                  <Link to="/login">Sign In to Workspace</Link>
                </Button>
              )}
              <Button type="button" variant="default" onClick={() => setUploadDialogOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ShellContext.Provider>
  );
}
