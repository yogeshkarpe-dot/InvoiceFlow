import { useNavigate } from "react-router-dom";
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

export function SessionExpiredDialog() {
  const { sessionExpiredReason, dismissSessionExpired } = useAuth();
  const navigate = useNavigate();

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
          <DialogDescription>{sessionExpiredReason}</DialogDescription>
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
              navigate("/login");
            }}
          >
            Sign In Again
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
