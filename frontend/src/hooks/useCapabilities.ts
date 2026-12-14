import * as React from "react";

import { checkHealth } from "@/lib/api";

type CapabilityStatus = "loading" | "ready" | "unavailable";

export function useCapabilities(enabled = true) {
  const [state, setState] = React.useState({
    status: "loading" as CapabilityStatus,
    liveExtraction: false,
    passwordRecovery: false,
  });

  React.useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void checkHealth({ signal: controller.signal }).then((health) => {
      if (controller.signal.aborted) return;
      const valid = typeof health.live_extraction_enabled === "boolean";
      setState({
        status: valid ? "ready" : "unavailable",
        liveExtraction: valid && health.live_extraction_enabled === true,
        passwordRecovery: health.password_recovery_available === true,
      });
    }).catch(() => {
      if (!controller.signal.aborted) {
        setState({ status: "unavailable", liveExtraction: false, passwordRecovery: false });
      }
    });
    return () => controller.abort();
  }, [enabled]);

  return { ...state, reset: () => setState({ status: "loading", liveExtraction: false, passwordRecovery: false }) };
}
