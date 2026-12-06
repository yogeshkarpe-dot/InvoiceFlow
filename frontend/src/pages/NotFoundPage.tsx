import { Link } from "react-router-dom";
import { ArrowLeft, FileQuestion } from "lucide-react";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg-canvas px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex justify-center">
          <BrandLogo variant="auth" />
        </div>
        <EmptyState
          icon={<FileQuestion className="size-5 text-text-secondary" aria-hidden="true" />}
          title="Page not found (404)"
          description="The requested route does not exist in InvoiceFlow AI. Return to the workspace root to continue."
          action={
            <Button asChild variant="default">
              <Link to="/">
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back to Home
              </Link>
            </Button>
          }
        />
      </div>
    </div>
  );
}
