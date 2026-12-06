import { Navigate, Outlet, useLocation } from "react-router-dom";

import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/contexts/auth-context";
import { sanitizeNextPath } from "@/lib/navigation";

function AuthInitializingScreen() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <Spinner size="lg" label="Restoring workspace session" />
      <p className="text-[13px] leading-[18px] text-text-secondary">
        Verifying workspace session...
      </p>
    </div>
  );
}

/** Requires an authenticated private workspace session; otherwise redirects to `/login?next=...`. */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "initializing") {
    return <AuthInitializingScreen />;
  }

  if (status !== "authenticated") {
    const target = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/login?next=${encodeURIComponent(target)}`} replace />;
  }

  return <Outlet />;
}

/** Guest routes (Sign In / Register / Forgot / Reset): redirects authenticated users to destination. */
export function GuestOnlyRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "initializing") {
    return <AuthInitializingScreen />;
  }

  if (status === "authenticated") {
    const search = new URLSearchParams(location.search);
    const nextPath = sanitizeNextPath(search.get("next"));
    return <Navigate to={nextPath} replace />;
  }

  return <Outlet />;
}
