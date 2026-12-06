import * as React from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  Download,
  FileText,
  MoreHorizontal,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";

import { BrandLogo, BrandMark } from "@/components/brand/BrandLogo";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pagination } from "@/components/ui/pagination";
import { PasswordInput } from "@/components/ui/password-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast-context";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { addMoneyStrings, formatCurrency, multiplyQtyByUnitPrice } from "@/lib/decimal";

const COLOR_SWATCHES = [
  { name: "bg/canvas", hex: "#FAF9F6", textClass: "text-text-primary" },
  { name: "bg/surface", hex: "#FFFFFF", textClass: "text-text-primary" },
  { name: "bg/sidebar", hex: "#F3F4F6", textClass: "text-text-primary" },
  { name: "bg/advisory-warm", hex: "#FDF8F6", textClass: "text-text-primary" },
  { name: "brand/primary", hex: "#1D4ED8", textClass: "text-white" },
  { name: "brand/secondary", hex: "#0F172A", textClass: "text-white" },
  { name: "brand/dark-accent", hex: "#60A5FA", textClass: "text-slate-950" },
  { name: "status/success", hex: "#047857", textClass: "text-white" },
  { name: "status/warning", hex: "#B45309", textClass: "text-white" },
  { name: "status/danger", hex: "#B91C1C", textClass: "text-white" },
] as const;

export function ComponentShowcasePage() {
  const { toast } = useToast();
  const [checkedA, setCheckedA] = React.useState(true);
  const [checkedB, setCheckedB] = React.useState(false);
  const [currencyFilter, setCurrencyFilter] = React.useState("USD");
  const [page, setPage] = React.useState(2);

  const sampleLineTotal = multiplyQtyByUnitPrice("12.0000", "200.0000");
  const sampleSum = addMoneyStrings(sampleLineTotal, "240.00");

  return (
    <div className="min-h-screen bg-bg-canvas text-text-primary">
      <header className="sticky top-0 z-30 border-b border-border-default bg-bg-surface/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo variant="horizontal" />
            <Badge variant="info" shape="square">
              DEV Showcase · Figma 4:2
            </Badge>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link to="/">
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Route Placeholders
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <section aria-labelledby="showcase-heading" className="space-y-1">
          <h1
            id="showcase-heading"
            className="text-[24px] leading-[32px] font-semibold tracking-[-0.02em] text-text-primary"
          >
            InvoiceFlow AI Design System &amp; Component Showcase
          </h1>
          <p className="text-[14px] leading-[20px] text-text-secondary">
            Development-only visual verification against Figma Foundations (3:68), Stream Fold
            Brand Identity (59:439), and Shared Components (4:2).
          </p>
        </section>

        {/* 1. Brand Identity */}
        <section aria-labelledby="brand-section" className="space-y-4">
          <h2 id="brand-section" className="text-[18px] leading-[26px] font-semibold">
            1. Stream Fold Brand Lockups &amp; Surface Themes
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Light Canvas Lockups</CardTitle>
                <CardDescription>Horizontal, Auth-Header, Compact-Nav &amp; Mark</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex flex-wrap items-center gap-6 rounded-[var(--radius-md)] border border-border-default bg-bg-canvas p-4">
                  <BrandLogo variant="horizontal" theme="light" />
                  <BrandLogo variant="auth" theme="light" />
                  <BrandLogo variant="compact" theme="light" />
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <BrandMark theme="light" size={32} />
                  <BrandMark theme="mono-dark" size={32} />
                  <BrandMark theme="light" size={16} />
                  <span className="text-xs text-text-secondary">
                    32px primary, monochrome &amp; 16px favicon minimum size
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-800 bg-brand-secondary text-white">
              <CardHeader>
                <CardTitle className="text-white">Dark Surface Lockups</CardTitle>
                <CardDescription className="text-slate-300">
                  Inverted white spine with Sky-Cobalt (#60A5FA) fold planes
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex flex-wrap items-center gap-6 rounded-[var(--radius-md)] border border-slate-800 bg-[#090D16] p-4">
                  <BrandLogo variant="horizontal" theme="dark" />
                  <BrandLogo variant="compact" theme="dark" />
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <BrandMark theme="dark" size={32} />
                  <BrandMark theme="mono-light" size={32} />
                  <BrandLogo variant="stacked" theme="dark" />
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 2. Design Tokens & Typography */}
        <section aria-labelledby="tokens-section" className="space-y-4">
          <h2 id="tokens-section" className="text-[18px] leading-[26px] font-semibold">
            2. Approved Color Tokens, Typography &amp; Fixed-Point Decimal Formatting
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-5">
            {COLOR_SWATCHES.map((swatch) => (
              <div
                key={swatch.name}
                className="overflow-hidden rounded-[var(--radius-md)] border border-border-default bg-bg-surface shadow-[var(--shadow-subtle)]"
              >
                <div
                  className={`flex h-14 items-end px-3 py-2 text-xs font-medium ${swatch.textClass}`}
                  style={{ backgroundColor: swatch.hex }}
                >
                  <span className="font-mono-tabular">{swatch.hex}</span>
                </div>
                <div className="px-3 py-2 text-xs font-medium text-text-primary">{swatch.name}</div>
              </div>
            ))}
          </div>

          <Card>
            <CardContent className="grid gap-4 pt-5 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-medium tracking-[0.04em] text-text-secondary uppercase">
                  Type Hierarchy (Inter + Geist)
                </p>
                <p className="text-[24px] leading-[32px] font-semibold tracking-[-0.02em]">
                  Display PageTitle · 24px SemiBold
                </p>
                <p className="text-[18px] leading-[26px] font-semibold tracking-[-0.015em]">
                  Heading Section · 18px SemiBold
                </p>
                <p className="text-[14px] leading-[20px] text-text-secondary">
                  Body Base 14px/20px — high-contrast ledger prose (#475569 on #FFFFFF).
                </p>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-medium tracking-[0.04em] text-text-secondary uppercase">
                  JetBrains Mono Tabular Numerals (Zero Float Math)
                </p>
                <p className="font-mono-tabular text-[24px] leading-[32px] font-bold">
                  {formatCurrency("14690.00", "USD")}
                </p>
                <p className="font-mono-tabular text-[13px] leading-[18px] text-text-secondary">
                  12.0000 × 200.0000 = {formatCurrency(sampleLineTotal, "USD")} (+240.00 tax =&gt;{" "}
                  {formatCurrency(sampleSum, "USD")})
                </p>
                <p className="font-mono-tabular text-xs text-text-muted">
                  SHA-256: 8f4b9c20e1... · INV-MES-2026-41O
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* 3. Buttons, IconButton, Inputs & Selection Controls */}
        <section aria-labelledby="controls-section" className="space-y-4">
          <h2 id="controls-section" className="text-[18px] leading-[26px] font-semibold">
            3. Buttons, IconButtons, Inputs &amp; Form Controls
          </h2>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Buttons &amp; Accessible Disabled Contrast</CardTitle>
                <CardDescription>
                  36px control height, Cobalt focus ring (#BFDBFE), and WCAG AA disabled labels
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="default">
                    <Upload className="size-4" aria-hidden="true" />
                    Primary CTA
                  </Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="success">
                    <Check className="size-4" aria-hidden="true" />
                    Approve
                  </Button>
                  <Button variant="destructive">Reject</Button>
                  <Button variant="ghost">Ghost</Button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="default" disabled>
                    Disabled Primary
                  </Button>
                  <Button variant="success" disabled>
                    Disabled Approve
                  </Button>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <IconButton aria-label="Download exported CSV" variant="outline">
                        <Download className="size-4" />
                      </IconButton>
                    </TooltipTrigger>
                    <TooltipContent>Download CWE-1236 safe CSV</TooltipContent>
                  </Tooltip>
                  <IconButton aria-label="Add line item" variant="default" size="icon-sm">
                    <Plus className="size-4" />
                  </IconButton>
                  <IconButton aria-label="Delete draft" variant="destructive" size="icon-sm">
                    <Trash2 className="size-4" />
                  </IconButton>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Inputs, PasswordInput, Textarea, Select &amp; Checkbox</CardTitle>
                <CardDescription>
                  Explicit &quot;Not detected (null)&quot; state prevents silent false-zero defaults
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(event) => event.preventDefault()}
                  className="grid gap-4 sm:grid-cols-2"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="showcase-invoice-num">Invoice Number</Label>
                    <Input
                      id="showcase-invoice-num"
                      name="invoiceNumber"
                      autoComplete="off"
                      defaultValue="INV-2026-884"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="showcase-null-tax">Tax Amount (Null Missing)</Label>
                    <Input
                      id="showcase-null-tax"
                      name="taxAmount"
                      autoComplete="off"
                      state="null-missing"
                      placeholder="Not detected (null)"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="showcase-error-total">Total Amount (Mismatch Error)</Label>
                    <Input
                      id="showcase-error-total"
                      name="totalAmount"
                      autoComplete="off"
                      aria-invalid="true"
                      defaultValue="1499.00"
                      className="font-mono-tabular"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="showcase-password">Account Password</Label>
                    <PasswordInput
                      id="showcase-password"
                      name="password"
                      autoComplete="current-password"
                      defaultValue="CorrectHorseBattery9"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="showcase-currency">Active Currency</Label>
                    <Select name="currency" value={currencyFilter} onValueChange={setCurrencyFilter}>
                      <SelectTrigger id="showcase-currency">
                        <SelectValue placeholder="Choose currency" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="USD">USD ($) — US Dollar</SelectItem>
                        <SelectItem value="EUR">EUR (€) — Euro</SelectItem>
                        <SelectItem value="GBP">GBP (£) — British Pound</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2 pt-1">
                    <p className="text-xs font-medium tracking-[0.01em] text-text-secondary">
                      Verification Acknowledgements
                    </p>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="chk-math"
                        name="mathVerified"
                        checked={checkedA}
                        onCheckedChange={(v) => setCheckedA(v === true)}
                      />
                      <Label
                        htmlFor="chk-math"
                        className="cursor-pointer font-normal text-text-primary"
                      >
                        Totals reconciled deterministically
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="chk-dup"
                        name="duplicateOverride"
                        checked={checkedB}
                        onCheckedChange={(v) => setCheckedB(v === true)}
                      />
                      <Label
                        htmlFor="chk-dup"
                        className="cursor-pointer font-normal text-text-primary"
                      >
                        Confirm duplicate override
                      </Label>
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="showcase-notes">Review Notes</Label>
                    <Textarea
                      id="showcase-notes"
                      placeholder="Optional audit note or mandatory rejection reason (>= 5 chars)..."
                    />
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 4. Badges, Alerts, Dialog, Dropdown & Toasts */}
        <section aria-labelledby="feedback-section" className="space-y-4">
          <h2 id="feedback-section" className="text-[18px] leading-[26px] font-semibold">
            4. StatusBadges, Alerts, Dialog, DropdownMenu &amp; Toast Notifications
          </h2>
          <Card>
            <CardContent className="space-y-5 pt-5">
              <div className="flex flex-wrap gap-2">
                <StatusBadge domain="invoice" value="needs_review" />
                <StatusBadge domain="invoice" value="approved" />
                <StatusBadge domain="invoice" value="rejected" />
                <StatusBadge domain="invoice" value="failed" />
                <StatusBadge domain="validation" value="passed" />
                <StatusBadge domain="validation" value="warning" />
                <StatusBadge domain="validation" value="failed" />
                <StatusBadge domain="duplicate" value="none" />
                <StatusBadge domain="duplicate" value="potential_duplicate" />
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <Alert variant="success">
                  <AlertTitle>TOTAL_MISMATCH Cleared</AlertTitle>
                  <AlertDescription>
                    Line totals, subtotal, tax, and invoice total reconcile within ±$0.05.
                  </AlertDescription>
                </Alert>
                <Alert variant="warning">
                  <AlertTitle>Potential Near Duplicate (±3 days)</AlertTitle>
                  <AlertDescription>
                    Matched Metro Freight INV-MES-2026-410 ($2,420.00). Override requires reason.
                  </AlertDescription>
                </Alert>
                <Alert variant="destructive">
                  <AlertTitle>SUBTOTAL_MISMATCH (-$120.00)</AlertTitle>
                  <AlertDescription>
                    Expected line sum $1,420.00 vs extracted subtotal $1,300.00.
                  </AlertDescription>
                </Alert>
                <Alert variant="advisory">
                  <AlertTitle>Direction 3 Guided Verification Notice</AlertTitle>
                  <AlertDescription>
                    Step 2 of 3: Reconcile extracted fields side-by-side before terminal approval.
                  </AlertDescription>
                </Alert>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-border-default pt-4">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline">Open Dialog Preview</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Confirm Duplicate Override</DialogTitle>
                      <DialogDescription>
                        Approving a flagged duplicate records an immutable audit event with your
                        justification.
                      </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                      <Button variant="secondary" type="button">
                        Cancel
                      </Button>
                      <Button variant="success" type="button">
                        Approve Override
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline">
                      Actions Menu
                      <ChevronDown className="size-4" aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuLabel>Invoice Actions</DropdownMenuLabel>
                    <DropdownMenuItem>
                      <ShieldCheck aria-hidden="true" />
                      Run Deterministic Check
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <Download aria-hidden="true" />
                      Export CSV Summary
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem destructive>
                      <Trash2 aria-hidden="true" />
                      Delete Draft
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    toast({
                      tone: "success",
                      title: "Invoice Approved",
                      description: "Immutable approval committed with audit event.",
                    })
                  }
                >
                  Trigger Success Toast
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    toast({
                      tone: "warning",
                      title: "Validation Warning",
                      description: "DUE_BEFORE_INVOICE_DATE flagged on review.",
                    })
                  }
                >
                  Trigger Warning Toast
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    toast({
                      tone: "error",
                      title: "409 CONFLICT",
                      description: "Approved invoices cannot be edited.",
                    })
                  }
                >
                  Trigger Error Toast
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* 5. Table, Pagination, Skeleton, Spinner, EmptyState & ErrorState */}
        <section aria-labelledby="data-section" className="space-y-4">
          <h2 id="data-section" className="text-[18px] leading-[26px] font-semibold">
            5. Table Primitives, Pagination, Skeleton, Spinner, EmptyState &amp; ErrorState
          </h2>

          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Validation</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="w-12 text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-mono-tabular font-medium">INV-2026-884</TableCell>
                  <TableCell>Northstar Logistics</TableCell>
                  <TableCell>
                    <StatusBadge domain="invoice" value="approved" />
                  </TableCell>
                  <TableCell>
                    <StatusBadge domain="validation" value="passed" />
                  </TableCell>
                  <TableCell className="font-mono-tabular text-right font-medium">
                    {formatCurrency("4850.00", "USD")}
                  </TableCell>
                  <TableCell className="text-right">
                    <IconButton aria-label="More options for INV-2026-884" size="icon-sm">
                      <MoreHorizontal className="size-4" />
                    </IconButton>
                  </TableCell>
                </TableRow>
                <TableRow tone="warning">
                  <TableCell className="font-mono-tabular font-medium">INV-MES-2026-41O</TableCell>
                  <TableCell>Metro Express Supply</TableCell>
                  <TableCell>
                    <StatusBadge domain="invoice" value="needs_review" />
                  </TableCell>
                  <TableCell>
                    <StatusBadge domain="validation" value="warning" />
                  </TableCell>
                  <TableCell className="font-mono-tabular text-right font-medium">
                    {formatCurrency("2420.00", "USD")}
                  </TableCell>
                  <TableCell className="text-right">
                    <IconButton aria-label="More options for INV-MES-2026-41O" size="icon-sm">
                      <MoreHorizontal className="size-4" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
            <Pagination
              page={page}
              pageSize={20}
              totalItems={54}
              totalPages={3}
              onPageChange={setPage}
            />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Loading Skeletons &amp; Spinner</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <Spinner size="default" />
                  <span className="text-[13px] text-text-secondary">
                    Extracting structured JSON fields...
                  </span>
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-4/5" />
                </div>
              </CardContent>
            </Card>

            <EmptyState
              icon={<Search className="size-5 text-text-secondary" aria-hidden="true" />}
              title="No invoices match your active filters"
              description="Try clearing search keywords or switching currency scope back to All."
              action={
                <Button size="sm" variant="outline" type="button">
                  Reset Filters
                </Button>
              }
              secondaryAction={
                <Button size="sm" variant="default" type="button">
                  <FileText className="size-3.5" aria-hidden="true" />
                  Try Demo Sample
                </Button>
              }
            />
          </div>

          <ErrorState
            title="Gemini Extraction Failed"
            errorCode="EXTRACTION_FAILED"
            message="Upstream provider timed out after 30s. Re-upload the local file or verify API status."
            onRetry={() =>
              toast({
                tone: "info",
                title: "Retry triggered",
                description: "Showcase retry handler invoked cleanly.",
              })
            }
            action={
              <Button size="sm" variant="outline" type="button">
                <AlertTriangle className="size-3.5" aria-hidden="true" />
                Inspect Error Code
              </Button>
            }
          />
        </section>
      </main>
    </div>
  );
}
