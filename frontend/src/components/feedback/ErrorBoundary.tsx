import * as React from "react";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    // Keep console error clean without surfacing sensitive internal traces in the DOM.
    if (import.meta.env.DEV) {
      console.error("ErrorBoundary caught unexpected render error:", error, errorInfo);
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-bg-canvas px-4 py-10">
        <Card className="w-full max-w-lg">
          <CardHeader className="items-start gap-3">
            <BrandLogo variant="auth" />
          </CardHeader>
          <CardContent className="space-y-4">
            <ErrorState
              title="Application encountered an unexpected error"
              errorCode="UNHANDLED_UI_ERROR"
              message="Your workspace view encountered an unexpected interruption. Reloading restores clean application state."
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="default"
                onClick={() => window.location.assign("/")}
              >
                Return to Home
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => this.setState({ hasError: false })}
              >
                Retry Render
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }
}
