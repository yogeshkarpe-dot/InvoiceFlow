# Frontend Implementation Specification — InvoiceFlow AI (MVP)

**Document Version:** 1.0 (Post-Figma Design Review & Audit)  
**Target Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 (`@tailwindcss/vite`) + shadcn/ui (`new-york`) + Lucide (`lucide-react`) + Recharts (`recharts`)  
**Approved Visual Direction:** Hybrid — **Direction 1 (Precision Ledger)** overall workspace & data discipline + **Direction 3 (Warm Advisory)** 3-step guided invoice review workflow  
**Figma Master File:** [InvoiceFlow AI — MVP Design System & Screens](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7)  
**Source References:** [API_CONTRACT.md](API_CONTRACT.md) | [DATABASE_DESIGN.md](DATABASE_DESIGN.md) | [SCREEN-INVENTORY.md](SCREEN-INVENTORY.md) | [SECURITY.md](SECURITY.md) | [AGENTS.md](../AGENTS.md)

> **Starter-Plan Canvas Note:** Because the project Figma workspace is on the free Starter plan (capped at 3 pages and 1 mode per variable collection), all 8 design sections (`00 — Cover` through `07 — Developer Handoff`) live inside 3 clean top-level pages, keeping Sections `03`–`06` on Page 2 so interactive prototype transitions work seamlessly end-to-end.

---

## 1. Design Review & Alignment Audit Summary

Prior to approving implementation, every Figma screen, token, component variant, and prototype transition was audited directly against the implemented FastAPI backend (`backend/app/`) and specifications (`docs/`). The following issues were identified and resolved in Figma:

| Audit Category | Finding Before Fix | Resolution Applied in Figma |
|---|---|---|
| **Status Transitions & Missing States** | Clicking **Save & Re-validate** (`PATCH`) on `S-04` jumped directly to `S-04d Approved`, skipping explicit human approval; `Rejected`, `Failed`, and `Ready to Approve` states lacked visual screens; `M-03 Confirm Rejection` had no destination. | Added **`S-04e / Corrected & Re-validated (Ready to Approve)`**, **`S-04g / Rejected Immutable Terminal State`**, and **`S-04f / Failed Recovery + Audit Diff & Raw JSON`**. Re-wired `S-04 Save & Re-validate -> S-04e Ready -> Approve Invoice -> S-04d Approved` and `M-03 Confirm Rejection -> S-04g Rejected`. |
| **Backend Data & Validation Copy Accuracy** | `S-01`/`S-02`/`S-03`/`S-04` displayed sample IDs (`INV-AFL-2026-088`, `$16,740.00`) that did not match `demo/seed.py` or `demo/fixtures.py`; `ValidationAlert (Warning)` falsely cited missing optional `PO number` (not emitted by `validation.py`). | Synced all screens to exact `seed.py` metrics (`$14,690.00` approved across 4 USD invoices, `7 USD / 1 EUR`, `INV-2026-884`, `INV-MES-2026-41O`, `INV-EU-2026-219`, `INV-2026-771`), `fixtures.py` (`apex-missing-tax` & co.), and real `validation.py` codes (`MISSING_SUBTOTAL`, all 8 errors + 3 warnings, and 3 `duplicate.py` signals). |
| **Component Variant Consistency** | Multi-variant components (`StatusBadge`, `ValidationBadge`, `DuplicateBadge`, `ValidationAlert`, `ToastNotification`) inherited variant 0's hoisted `TEXT` property default on instantiation, showing wrong text on red/green/amber badges. | Unlinked hoisted `TEXT` properties on fixed-label semantic `ComponentSet`s, added fluid `FILL` width to `LineItemRow`, and synchronized all Page 2 instances cleanly. |
| **Missing Controls & Redundant Chrome** | `S-04` TopBar duplicated a `"Raw AI JSON"` button already represented by the workbench tab; `S-04` omitted date/terms metadata and line action controls; `S-05` (`Operator` header) omitted the `Sign Out` button and audit filter bar. | Replaced duplicate TopBar button on `S-04` with `StatusBadge` + `AI 94.0%` pill; added Date/Due/Currency/Terms strip and `Auto-Sum Lines` / `+ Add Row` controls; added `Sign Out` + filter bar to `S-05`. |
| **Accessibility (WCAG 2.1 AA)** | `#64748B` (`text/muted`) on `#F1F5F9` (`bg/muted`) measured `4.41:1` (< `4.5:1` AA threshold for small text); disabled buttons used opacity dimming with low contrast; focus rings were undocumented. | Re-bound muted headers/neutral badges/disabled button labels to `#475569` (`7.05:1` on `#F1F5F9` / `7.5:1` on `#FFFFFF`), styled disabled buttons with solid muted contrast surfaces, and added `Focus/Ring-Cobalt` effect style (`#BFDBFE` outer ring). |
| **Responsiveness (`768px` & `390px`)** | `R-02` Mobile Review lacked tab access to `PDF`, `Audit Trail`, and `Raw AI JSON`; `R-03`/`R-04` cards needed distinct invoice rows. | Added `[Fields & Math] [PDF] [Audit (2)] [JSON]` segmented bar to `R-02` and populated distinct `seed.py` records in `R-03`/`R-04`. |

---

## 2. Design Tokens & Tailwind v4 Mapping (`frontend/src/index.css`)

All semantic variables from Figma Page 1 (`01 — Design Foundations`) map cleanly to Tailwind CSS v4 CSS custom properties alongside shadcn/ui variables in `frontend/src/index.css`:

| Figma Token | Hex Value | CSS Custom Property | Tailwind Usage / Notes |
|---|---|---|---|
| `bg/canvas` | `#FAF9F6` | `--background` / `--bg-canvas` | App page canvas (Warm Alabaster, Direction 1) |
| `bg/surface` | `#FFFFFF` | `--card` / `--bg-surface` | Cards, panels, modals, top bar |
| `bg/sidebar` | `#F3F4F6` | `--bg-sidebar` | Fixed `228px` desktop navigation rail |
| `bg/muted` | `#F1F5F9` | `--muted` / `--bg-muted` | Table headers (`TableHeader`), tab wells, disabled button fill |
| `bg/subtle` | `#F8FAFC` | `--bg-subtle` | Alternating info rows, readonly panels |
| `bg/advisory-warm` | `#FDF8F6` | `--bg-advisory-warm` | Direction 3 3-step review bar, highlighted review queue/card callouts |
| `border/default` | `#E2E8F0` | `--border` / `--border-default` | Primary `1px` crisp dividers & card frames |
| `border/strong` | `#CBD5E1` | `--border-strong` | Input resting border, PDF paper frame |
| `border/warm` | `#F5EBE6` | `--border-warm` | Warm advisory container border |
| `text/primary` | `#0F172A` | `--foreground` / `--text-primary` | Primary ink (`17.1:1` contrast) |
| `text/secondary` | `#475569` | `--muted-foreground` / `--text-secondary` | Table headers, secondary labels (`>= 7.0:1` WCAG AA/AAA safe even on `#F1F5F9`) |
| `text/muted` | `#64748B` | `--text-muted` | Helper captions strictly on `#FFFFFF` / `#FAF9F6` backgrounds (`4.76:1`) |
| `brand/primary` | `#1D4ED8` | `--primary` / `--brand-primary` | Cobalt primary actions, active links |
| `brand/hover` | `#1E40AF` | `--brand-hover` | Primary hover & active status ink |
| `brand/soft-bg` / `border` | `#EFF6FF` / `#BFDBFE` | `--brand-soft-bg` / `--ring` | Active nav background, focus ring (`3px` spread) |
| `status/success-{fg,bg,border}` | `#047857` / `#ECFDF5` / `#A7F3D0` | `--status-success-*` | Approved status, Math Passed, Success toast |
| `status/warning-{fg,bg,border}` | `#B45309` / `#FFFBEB` / `#FDE68A` | `--status-warning-*` | Warnings, Near Duplicate, `"Not detected (null)"` inputs |
| `status/danger-{fg,bg,border}` | `#B91C1C` / `#FEF2F2` / `#FECACA` | `--destructive` / `--status-danger-*` | Blocking errors, Rejected, Exact duplicate / HTTP errors |

### Typography & Tabular Numeral Rules
- **UI Sans:** `Inter` (`400`, `500`, `600`, `700`).
- **Financial & Audit Monospace:** `JetBrains Mono` (`400`, `500`, `700`) with CSS `font-variant-numeric: tabular-nums`.
- **Mandatory Formatting Rule:** Never parse money, quantities, or totals with JS `Number`/`float` for arithmetic display logic. Preserve backend `Decimal` strings (`"1250.00"`, `"2.0000"`) and render missing values (`null`) explicitly as `"Not detected (null)"` rather than `"0.00"`.

---

## 3. Tech Stack Verification

Confirmed against `frontend/package.json` and `AGENTS.md`:
- **Installed today:** `react` (`^19.3.1`), `react-dom` (`^19.3.1`), `vite` (`^8.4.1`), `typescript` (`^5.9.0`), `tailwindcss` + `@tailwindcss/vite` (`^4.3.5`), `lucide-react` (`^1.87.0`), `class-variance-authority`, `clsx`, `tailwind-merge`, shadcn `new-york` (`components.json`), `vitest`, `@testing-library/react`.
- **Mandated additions within approved stack (no paid/out-of-stack libraries):**
  1. `recharts` — Required by `AGENTS.md` §3 for `S-01` Monthly Spend BarChart and Vendor / Status charts.
  2. `react-router-dom` (or native lightweight typed router; `react-router-dom` v7 recommended for `/`, `/invoices`, `/invoices/:id`, `/audit` plus location state for freshly uploaded local `File` `ObjectURL` previews).
  3. Standard shadcn/ui primitives generated locally via CLI or local source in `src/components/ui/`: `alert`, `badge` (installed), `button` (installed), `card` (installed), `checkbox`, `dialog`, `dropdown-menu`, `input`, `label`, `select`, `separator`, `skeleton`, `table`, `tabs`, `textarea`, `tooltip`, and a lightweight toast provider (e.g., `sonner` or zero-dependency accessible context toast).

---

## 4. Route Map & Navigation Architecture

| Route / Overlay | Screen ID | Purpose | Auth & Workspace Scope | Primary Empty/Loading/Error UX |
|---|---|---|---|---|
| `/` | `S-01` | Executive Dashboard | Public (`is_demo=true`) or Operator (`is_demo=false`) | KPI skeletons + `>2.5s` Render cold-start wake banner; empty CTA to Upload/Sample; inline Retry alert |
| `/invoices` | `S-02` | Invoice History & Queue | Public (`is_demo=true`) or Operator (`is_demo=false`) | Table row skeletons; `"No matching filters"` reset CTA; server paginated sorting |
| `/invoices/:id` | `S-04` | Split-Screen Review, Correction & Details Workbench | Public (Demo seeded or sessionStorage sample) or Operator (`PATCH`/actions live) | Split skeletons; `persisted_original_file=false` metadata & local file attach fallback (`GAP-05`); `404` workspace mismatch guard |
| `/audit` | `S-05` | Global Ledger Audit Log | Public (`is_demo=true`) or Operator (`is_demo=false`) | Filter bar + chronological timeline skeletons; empty message; error retry |
| *Overlay* | `S-03` | Upload & Synthetic Sample Extraction Modal | Sample tab always available; Live Upload requires Operator Bearer token (or local dev opt-in) | Client `<=5 MB`/type precheck + 3-step stepper; explicit `409`/`413`/`415`/`422`/`429`/`504` alerts |
| *Overlay* | `M-01` | Operator Sign-In Dialog | Public -> exchanges passcode for `sessionStorage` Bearer token (`5/min` IP rate limit) | Inline `401` / `429` feedback |
| *Overlay* | `M-02` | Duplicate Override Approval Confirmation | Operator confirm + reason `>= 5` chars (or Sandbox commit in Demo) | Blocks submit until checkbox checked + `reason.trim().length >= 5` |
| *Overlay* | `M-03` | Rejection Reason Dialog | Operator reason `>= 5` chars + permanent lock warning | Blocks submit until `reason.trim().length >= 5`; locks invoice on success |
| *Overlay* | `M-04` | CSV Export Options Dialog | `Summary` (`summary`) vs `Line Items` (`line_items`), inherits `/invoices` query filters | Formula-injection safe (`CWE-1236`) indicator; streams CSV or exports Demo Sandbox rows |
| `*` | — | Redirect or 404 Back-to-Dashboard Card | Any | Clean button to `/` |

---

## 5. Component Mapping (Figma -> Frontend React Architecture)

| Figma Component (`02 — Components`) | Target Frontend Module | Underlying Primitive / Library | Key Props & State Contract |
|---|---|---|---|
| `SidebarNav` + `TopContextBar` | `src/components/layout/AppShell.tsx` | Custom Tailwind + `lucide-react` (`LayoutDashboard`, `FileText`, `Clock`) + shadcn `Button`, `Badge` | `mode`, `health`, `expiresAt`, `onOpenUpload()`, `onOpenLogin()`, `onResetDemo()`, `onLogout()` |
| `ModePill` | `src/components/common/ModePill.tsx` | shadcn `Badge` (`bg/status-warning` vs `brand/soft`) | `"demo" | "operator"` |
| `Button` (`Primary`, `Secondary`, `Success`, `Danger`, `Ghost`, `Disabled`) | `src/components/ui/button.tsx` | shadcn `Button` (extend variants `success`, `danger`) | Explicit accessible disabled contrast (`bg-slate-100 text-slate-600 border-slate-300`), `title` / tooltip reason when disabled |
| `InputField` (incl. `NullMissing` & `Error`) | `src/components/common/LedgerInput.tsx` | shadcn `Input` + `Label` | `value: string | null`, `isNullMissing`, dashed Amber border + `"Not detected (null)"` affordance without mutating null to `"0.00"` |
| `StatusBadge` / `ValidationBadge` / `DuplicateBadge` | `src/components/invoices/InvoiceBadges.tsx` | shadcn `Badge` + `lucide-react` (`Check`, `AlertTriangle`, `XCircle`, `Copy`) | Always renders icon + unambiguous label (never color-only) |
| `ReviewStepHeader` (D3 Guided Bar) | `src/components/review/ReviewStepHeader.tsx` | Warm Advisory container (`bg-[#FDF8F6] border-[#F5EBE6]`) | Computes active step (`1 Inspect` → `2 Verify` → `3 Decide`) from live inspection/validation state |
| `ValidationAlert` & `DuplicateAlertCard` | `src/components/review/ValidationPanel.tsx` | shadcn `Alert` + `Badge` + `Button` | Renders plain-English summary, `expected` vs `actual` vs `difference` for each of the 11 `validation.py` codes and 3 `duplicate.py` signals |
| `KpiCard` + Recharts Cards | `src/components/dashboard/KpiCard.tsx`, `SpendCharts.tsx` | shadcn `Card` + `recharts` (`ResponsiveContainer`, `BarChart`, horizontal vendor progress bars) | Strict single-currency scope (`active_currency`); `tabular-nums` on monospace totals |
| `TableHeader` / `TableRow` / `PaginationBar` | `src/components/invoices/InvoiceTable.tsx` | shadcn `Table` + `Button` | `48px` row height desktop; swaps to `InvoiceCard (MobileRow)` below `768px` |
| `LineItemRow` | `src/components/review/LineItemsEditor.tsx` | shadcn `Input` + `Badge` + `lucide-react` (`Plus`, `Trash2`, `Calculator`) | Editable `description`, `quantity`, `unit_price`, `tax_amount`, `line_total`; server-authoritative math badge (`±$0.02`) + UI convenience `Auto-Sum Lines` |
| `ToastNotification` | `src/components/ui/toaster.tsx` | Context Toast / `sonner` | Dismissible `role="status"` / `aria-live="polite"` notifications |
| `SkeletonBlock` & `EmptyErrorState` | `src/components/common/StateViews.tsx` | shadcn `Skeleton` + `Alert` | Handles Render cold-start (`>2.5s`), empty filtered lists (`Reset Filters`), and HTTP retry states |

---

## 6. Screen API Dependencies, Readiness & Sandbox Behavior

| Endpoint | Status | Used By | Frontend Behavior & Constraints |
|---|---|---|---|
| `GET /api/v1/health` | `[READY]` | `AppShell` | Poll on mount; triggers non-blocking Render wake banner after `2500ms` via existing `api.ts`. |
| `GET /api/v1/auth/session`, `POST /auth/login`, `POST /auth/logout` | `[READY]` | `AppShell`, `M-01` | Bearer token stored strictly in `sessionStorage` (cross-origin `*.pages.dev` → `*.onrender.com`); never cookies. |
| `GET /api/v1/demo/samples`, `POST /demo/extract-sample`, `POST /demo/validate-sandbox`, `GET /demo/assets/{asset_key}` | `[READY]` | `S-03`, `S-04`, `R-02` | Public Demo samples & sandbox edits stored strictly per browser visitor in `sessionStorage` (`Reset Demo` clears). Note **`GAP-08`**: `/demo/assets/{key}` currently resolves the 4 `DEMO_FIXTURES` keys; seeded DB keys use fallback local attach or client asset mapping until added in Phase 7. |
| `POST /api/v1/invoices/upload` | `[READY]` | `S-03` | Requires Operator Bearer token (unless local dev flag active). Holds uploaded `File` `ObjectURL` in route/context memory for `S-04` preview (`persisted_original_file=false`, **`GAP-05`**). |
| `GET /invoices/{id}`, `PATCH /{id}`, `POST /validate`, `/approve`, `/reject`, `GET /audit-events` | `[READY]` | `S-04`, `S-04d/e/f/g`, `M-02`, `M-03` | In **Operator Mode**, calls live backend endpoints atomically. `Approve` saves dirty changes first (`PATCH`) before `POST /approve`, checks blocking errors (`validation_status === "failed"` disables Approve), and routes `potential_duplicate` through `M-02`. In **Public Demo Mode**, interactive mutations update browser `sessionStorage` + call stateless `POST /demo/validate-sandbox`. |
| `GET /api/v1/dashboard/summary` | **`[GAP-01]`** | `S-01`, `R-04` | Implement in Milestone 1 (Phase 7 backend work) enforcing `is_demo` partitioning & strict per-currency aggregation. |
| `GET /api/v1/invoices` | **`[GAP-02]`** | `S-02`, `R-03` | Implement paginated/searchable/filterable list endpoint enforcing `is_demo` partitioning; merge client `sessionStorage` demo sandbox additions/edits on top of Demo response cleanly on client. |
| `GET /api/v1/invoices/export.csv` | **`[GAP-03]`** | `S-02`, `M-04` | Declare before `GET /invoices/{invoice_id}` in FastAPI; implement `CWE-1236` formula-injection prefixing (`'`), `summary` & `line_items` formats; support matching client CSV download in Demo Sandbox mode. |
| `GET /api/v1/audit-events` | **`[GAP-04]`** | `S-05` | Workspace-wide paginated/filterable chronological audit feed scoped by `is_demo`. |

---

## 7. Responsive & Accessibility Contracts

- **Breakpoints:**
  - **Desktop (`>= 1024px`, `1440px` reference):** `228px` fixed left sidebar, `52px` top context bar, `50% / 50%` Split Workbench on `S-04` (`min-height` independent vertical scroll on PDF preview vs editable workbench).
  - **Tablet (`768px–1023px`):** Slide-over sidebar drawer (`Menu`), collapsible Source Document accordion strip above `S-04` edit form, sticky bottom Save/Reject/Approve bar.
  - **Mobile (`< 768px`, `390px` reference):** Bottom tab navigation (`Dashboard`, `Invoices`, `Upload`, `Audit`), single-column stacked queue cards (`MobileRow`), segmented review tabs (`Fields & Math` | `PDF` | `Audit` | `JSON`) inside `S-04`, and responsive full-height sheets replacing wide desktop modals.
- **Accessibility Checklist:**
  - All foreground text meets WCAG 2.1 AA (`>= 4.5:1`; `#475569` on `#F1F5F9` `7.05:1`, `#0F172A` on `#FAF9F6`/`#FFFFFF` `> 16:1`).
  - Color is never the sole carrier of meaning (icons + explicit semantic labels on all status/validation/duplicate chips and `"Not detected (null)"` inputs).
  - Keyboard Tab traversal, visible `focus-visible` Cobalt focus rings (`#BFDBFE` ring + `#1D4ED8` border), proper `<label htmlFor>` bindings, and dialog focus trapping via Radix/shadcn `Dialog`.

---

## 8. Implementation Milestones (Remaining Execution Plan)

| Milestone | Scope | Key Deliverables & Verification Gates |
|---|---|---|
| **M1 — Missing Phase 7 Backend Endpoints** | Resolve `GAP-01`, `GAP-02`, `GAP-03`, `GAP-04`, and optionally map seeded assets (`GAP-08`) | `GET /dashboard/summary`, `GET /invoices`, `GET /invoices/export.csv` (`CWE-1236`), `GET /audit-events`; `pytest` + `ruff check .` passing 100% |
| **M2 — Frontend Tokens, Router & Sandbox/Auth Core** | Design system foundation & dual-mode client architecture | Update `index.css` & shadcn primitives; install `recharts` & router; `AuthContext` (`sessionStorage`), `DemoSandboxStore` (`sessionStorage` overlay), `api.ts` typed endpoints |
| **M3 — AppShell, Upload/Sample Modal (`S-03`) & Split Review Workbench (`S-04`)** | Priority AP processing flow | Responsive `AppShell`, `S-03` dual dropzone/sample picker, `DocumentViewer` (Demo PDF, Blob URL, or `GAP-05` local file re-attach), Direction 3 `ReviewStepHeader`, editable header/line items, `M-02`/`M-03` dialogs, `S-04d/e/f/g` state handling |
| **M4 — Dashboard (`S-01`), History & CSV Export (`S-02`), Audit Log (`S-05`)** | Analytics, ledger management & compliance | Single-currency Recharts dashboard, filterable/paginated table + mobile cards, `M-04` CSV export, `S-05` diff-expandable audit log |
| **M5 — Comprehensive QA, Accessibility & Build Verification** | End-to-end polish & CI readiness | `npx tsc --noEmit`, Vitest + RTL component/sandbox/math-display tests (`npm test`), `npm run build`, live FastAPI + Vite browser walkthrough across Desktop (`1440px`), Tablet (`768px`), Mobile (`390px`) |
