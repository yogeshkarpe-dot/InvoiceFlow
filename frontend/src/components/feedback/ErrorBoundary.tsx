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
    // Keep console clean in production without exposing stack details in the DOM.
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

export interface FeatureErrorBoundaryProps {
  children: React.ReactNode;
  title?: string;
  message?: string;
  errorCode?: string;
  resetKey?: string | number | null;
  fallbackAction?: React.ReactNode;
}

interface FeatureErrorBoundaryState {
  hasError: boolean;
  failedResetKey: string | number | null | undefined;
}

/**
 * Scoped ErrorBoundary for route views, charts, and document viewers so isolated render
 * or lazy chunk load failures degrade locally without tearing down the AppShell or user edits.
 */
export class FeatureErrorBoundary extends React.Component<
  FeatureErrorBoundaryProps,
  FeatureErrorBoundaryState
> {
  state: FeatureErrorBoundaryState = {
    hasError: false,
    failedResetKey: undefined,
  };

  static getDerivedStateFromError(): Partial<FeatureErrorBoundaryState> {
    return { hasError: true };
  }

  static getDerivedStateFromProps(
    props: FeatureErrorBoundaryProps,
    state: FeatureErrorBoundaryState,
  ): Partial<FeatureErrorBoundaryState> | null {
    if (state.hasError && state.failedResetKey !== props.resetKey) {
      return { hasError: false, failedResetKey: props.resetKey };
    }
    if (!state.hasError && state.failedResetKey !== props.resetKey) {
      return { failedResetKey: props.resetKey };
    }
    return null;
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error("FeatureErrorBoundary caught isolated render error:", error, errorInfo);
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <ErrorState
        title={this.props.title ?? "Section temporarily unavailable"}
        message={
          this.props.message ??
          "This view section encountered an error while rendering. You can retry without leaving your workspace."
        }
        errorCode={this.props.errorCode ?? "VIEW_RENDER_ERROR"}
        onRetry={() => this.setState({ hasError: false, failedResetKey: this.props.resetKey })}
        action={this.props.fallbackAction ?? (
          <Button
            type="button"
            variant="outline"
            title="Reload the application; unsaved edits will be lost"
            onClick={() => window.location.reload()}
          >
            Reload Page
          </Button>
        )}
      />
    );
  }
}
