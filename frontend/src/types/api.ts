export interface HealthResponse {
  status: "ok";
  database: "ok" | "unavailable";
  demo_seeded: boolean;
  gemini_configured: boolean;
  timestamp: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details: unknown;
}

export interface ApiErrorEnvelope {
  error: ApiErrorBody;
}
