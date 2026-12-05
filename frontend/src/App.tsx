import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ApiClientError, checkHealth, getApiBaseUrl } from "@/lib/api";
import type { HealthResponse } from "@/types/api";

type HealthState =
  | { status: "idle" }
  | { status: "loading"; isSlow: boolean }
  | { status: "success"; data: HealthResponse }
  | { status: "error"; message: string; code: string };

export function App() {
  const [healthState, setHealthState] = useState<HealthState>({ status: "idle" });

  const loadHealth = useCallback(async () => {
    setHealthState({ status: "loading", isSlow: false });
    try {
      const data = await checkHealth({
        onSlowRequest: () =>
          setHealthState((prev) =>
            prev.status === "loading" ? { status: "loading", isSlow: true } : prev,
          ),
      });
      setHealthState({ status: "success", data });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setHealthState({ status: "error", message: err.message, code: err.code });
      } else {
        setHealthState({
          status: "error",
          message: "Unable to connect to backend API.",
          code: "UNKNOWN_ERROR",
        });
      }
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight">InvoiceFlow AI</h1>
              <p className="text-xs text-muted-foreground">
                Monorepo Scaffolding &amp; Connectivity Status
              </p>
            </div>
          </div>
          <Badge variant="secondary">Phase: Scaffolding</Badge>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                Backend Health Check
              </CardTitle>
              <CardDescription>
                Target endpoint:{" "}
                <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
                  {getApiBaseUrl()}/health
                </code>
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadHealth()}
              disabled={healthState.status === "loading"}
            >
              <RefreshCw
                className={`h-4 w-4 ${healthState.status === "loading" ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </CardHeader>

          <CardContent className="space-y-4">
            {healthState.status === "idle" && (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                No health check has run yet. Click Refresh to verify backend connectivity.
              </div>
            )}

            {healthState.status === "loading" && (
              <div
                role="status"
                className="flex items-center gap-3 rounded-lg border bg-muted/40 p-4 text-sm"
              >
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <div>
                  <p className="font-medium">Checking backend health...</p>
                  {healthState.isSlow && (
                    <p className="text-xs text-muted-foreground">
                      Waking free-tier backend (~30–60s cold start)...
                    </p>
                  )}
                </div>
              </div>
            )}

            {healthState.status === "error" && (
              <div
                role="alert"
                className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  <div>
                    <p className="font-medium">Backend unreachable ({healthState.code})</p>
                    <p className="text-xs text-red-700">{healthState.message}</p>
                  </div>
                </div>
                <Button type="button" size="sm" variant="destructive" onClick={() => void loadHealth()}>
                  Retry Connection
                </Button>
              </div>
            )}

            {healthState.status === "success" && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  <span>
                    Connected to FastAPI backend (status:{" "}
                    <strong className="font-semibold">{healthState.data.status}</strong>)
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border p-3.5">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Database</span>
                      <Database className="h-4 w-4" />
                    </div>
                    <div className="mt-2">
                      <Badge
                        variant={healthState.data.database === "ok" ? "success" : "warning"}
                      >
                        {healthState.data.database}
                      </Badge>
                    </div>
                  </div>

                  <div className="rounded-lg border p-3.5">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Gemini API Key</span>
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="mt-2">
                      <Badge
                        variant={healthState.data.gemini_configured ? "success" : "secondary"}
                      >
                        {healthState.data.gemini_configured ? "Configured" : "Not configured"}
                      </Badge>
                    </div>
                  </div>

                  <div className="rounded-lg border p-3.5">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Demo Seed</span>
                      <FileSpreadsheet className="h-4 w-4" />
                    </div>
                    <div className="mt-2">
                      <Badge variant="secondary">
                        {healthState.data.demo_seeded ? "Seeded" : "Pending Phase 2"}
                      </Badge>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">
                  Last checked: {new Date(healthState.data.timestamp).toLocaleString()}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default App;
