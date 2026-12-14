import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  ShieldCheck,
  UploadCloud,
  XCircle,
} from "lucide-react";

import { Badge, type BadgeProps } from "@/components/ui/badge";
import type { DuplicateStatus, InvoiceStatus, ValidationStatus } from "@/types/api";

export type StatusBadgeDomain = "invoice" | "validation" | "duplicate";

export interface StatusBadgeProps {
  domain: StatusBadgeDomain;
  value: string;
  className?: string;
}

interface StatusPresentation {
  label: string;
  variant: NonNullable<BadgeProps["variant"]>;
  icon: React.ComponentType<{ className?: string }>;
}

const INVOICE_STATUS_MAP: Record<InvoiceStatus, StatusPresentation> = {
  uploaded: { label: "Uploaded", variant: "secondary", icon: UploadCloud },
  extracting: { label: "Extracting", variant: "info", icon: Loader2 },
  needs_review: { label: "Pending Review", variant: "info", icon: Clock },
  approved: { label: "Approved", variant: "success", icon: CheckCircle2 },
  rejected: { label: "Rejected", variant: "destructive", icon: XCircle },
  failed: { label: "Failed", variant: "destructive", icon: AlertCircle },
};

const VALIDATION_STATUS_MAP: Record<ValidationStatus, StatusPresentation> = {
  pending: { label: "Pending Check", variant: "secondary", icon: Clock },
  passed: { label: "Checks passed", variant: "success", icon: ShieldCheck },
  warning: { label: "Warning", variant: "warning", icon: AlertTriangle },
  failed: { label: "Needs correction", variant: "destructive", icon: AlertCircle },
};

const DUPLICATE_STATUS_MAP: Record<DuplicateStatus | "exact_duplicate", StatusPresentation> = {
  none: { label: "No Duplicate", variant: "secondary", icon: CheckCircle2 },
  potential_duplicate: { label: "Possible duplicate", variant: "warning", icon: Copy },
  exact_duplicate: { label: "Exact Duplicate", variant: "destructive", icon: Copy },
};

export function StatusBadge({ domain, value, className }: StatusBadgeProps) {
  let presentation: StatusPresentation;

  if (domain === "invoice") {
    presentation =
      INVOICE_STATUS_MAP[value as InvoiceStatus] ?? {
        label: "Result unavailable",
        variant: "outline",
        icon: Clock,
      };
  } else if (domain === "validation") {
    presentation =
      VALIDATION_STATUS_MAP[value as ValidationStatus] ?? {
        label: "Result unavailable",
        variant: "outline",
        icon: AlertTriangle,
      };
  } else {
    presentation =
      DUPLICATE_STATUS_MAP[value as DuplicateStatus | "exact_duplicate"] ?? {
        label: "Result unavailable",
        variant: "outline",
        icon: Copy,
      };
  }

  const Icon = presentation.icon;
  return (
    <Badge variant={presentation.variant} className={className}>
      <Icon
        className={value === "extracting" ? "size-3.5 animate-spin" : "size-3.5"}
        aria-hidden="true"
      />
      <span>{presentation.label}</span>
    </Badge>
  );
}
