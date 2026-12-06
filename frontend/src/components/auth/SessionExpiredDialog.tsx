import { useLocation, useNavigate } from "react-router-dom";
import { ShieldAlert } from "lucide-react";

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
import { sanitizeNextPath } from "@/lib/navigation";

/**
 * M-01 Session Expired modal displayed when silent refresh fails or token reuse is detected.
 * Preserves a safe internal ?next redirect destination so the reviewer returns where they left off.
 */
export function SessionExpiredDialog() {
  const { sessionExpiredReason, dismissSessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const currentInternalPath = sanitizeNextPath(
    `${location.pathname}${location.search}${location.hash}`,
  );
  const loginDestination =
    currentInternalPath !== "/"
      ? `/login?next=${encodeURIComponent(currentInternalPath)}`
      : "/login";

  return (
    <Dialog
      open={Boolean(sessionExpiredReason)}
      onOpenChange={(open) => {
        if (!open) dismissSessionExpired();
      }}
    >
      <DialogContent className="max-w-[480px]">
        <DialogHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-[var(--radius-md)] border border-status-warning-border bg-status-warning-bg text-status-warning-fg">
            <ShieldAlert className="size-5" aria-hidden="true" />
          </div>
          <DialogTitle>Session Expired</DialogTitle>
          <DialogDescription>
            {sessionExpiredReason} Any unsaved in-memory workspace state has been cleared for
            security.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              dismissSessionExpired();
              navigate("/");
            }}
          >
            Continue in Public Demo
          </Button>
          <Button
            type="button"
            variant="default"
            onClick={() => {
              dismissSessionExpired();
              navigate(loginDestination);
            }}
          >
            Sign In Again
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
