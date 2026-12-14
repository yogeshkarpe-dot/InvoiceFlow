import { useCapabilities } from "@/hooks/useCapabilities";

export function ProcessingAvailability() {
  const capability = useCapabilities();
  if (capability.status === "loading") return <span role="status">Checking invoice processing availability…</span>;
  if (capability.status === "unavailable") return <span>Invoice processing availability could not be checked. You can explore sample invoices in demo mode.</span>;
  if (!capability.liveExtraction) return <span>Live invoice processing is intentionally disabled in this hosted demo. You can explore sample invoices in demo mode.</span>;
  return <span>Upload an invoice to extract its details, check amounts and review possible duplicates.</span>;
}
