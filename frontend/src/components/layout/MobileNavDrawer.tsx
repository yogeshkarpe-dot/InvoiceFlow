import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link } from "react-router-dom";
import { LogIn, LogOut, RotateCcw, Upload, X } from "lucide-react";

import { SidebarNav } from "@/components/layout/SidebarNav";
import { Button, IconButton } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useDemoSandbox } from "@/contexts/demo-sandbox-context";

export interface MobileNavDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenUploadPlaceholder: () => void;
}

/**
 * Accessible Radix Dialog slide-over navigation drawer for Tablet (768px) and Mobile (390px).
 * Provides focus trapping, Escape dismissal, touch-friendly targets, and Demo/Account actions.
 */
export function MobileNavDrawer({
  open,
  onOpenChange,
  onOpenUploadPlaceholder,
}: MobileNavDrawerProps) {
  const { mode, user, logout } = useAuth();
  const { resetDemoSandbox } = useDemoSandbox();
  const returnFocusRef = React.useRef<HTMLElement | null>(null);

  const closeDrawer = () => onOpenChange(false);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 lg:hidden" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={() => {
            returnFocusRef.current = document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null;
          }}
          onCloseAutoFocus={(event) => {
            if (returnFocusRef.current?.isConnected) {
              event.preventDefault();
              returnFocusRef.current.focus();
            }
          }}
          className="fixed inset-y-0 left-0 z-50 flex w-[272px] max-w-[85vw] flex-col bg-bg-sidebar shadow-[var(--shadow-modal)] outline-none lg:hidden"
        >
          <DialogPrimitive.Title className="sr-only">
            Workspace Navigation Drawer
          </DialogPrimitive.Title>

          <DialogPrimitive.Close asChild>
            <IconButton
              aria-label="Close navigation menu"
              size="icon-sm"
              variant="ghost"
              className="absolute top-2.5 right-2.5 z-10 text-text-secondary hover:bg-bg-surface hover:text-text-primary"
            >
              <X className="size-4" />
            </IconButton>
          </DialogPrimitive.Close>

          <div className="min-h-0 flex-1 overflow-hidden">
            <SidebarNav
              mode={mode}
              user={user}
              isDrawer
              onNavigate={closeDrawer}
              className="w-full border-r-0"
            />
          </div>

          <div className="shrink-0 space-y-2 border-t border-border-default bg-bg-surface p-3">
            <Button
              type="button"
              size="sm"
              variant="default"
              className="w-full"
              onClick={() => {
                closeDrawer();
                onOpenUploadPlaceholder();
              }}
            >
              <Upload className="size-3.5" aria-hidden="true" />
              <span>+ Upload / Try Sample</span>
            </Button>

            {mode === "demo" ? (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    closeDrawer();
                    resetDemoSandbox();
                  }}
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </Button>
                <Button asChild size="sm" variant="secondary">
                  <Link to="/login" onClick={closeDrawer}>
                    <LogIn className="size-3.5" aria-hidden="true" />
                    <span>Sign In</span>
                  </Link>
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full text-status-danger-fg hover:bg-status-danger-bg hover:text-status-danger-fg"
                onClick={() => {
                  closeDrawer();
                  void logout();
                }}
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </Button>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
