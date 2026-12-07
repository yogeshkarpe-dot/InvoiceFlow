# Frontend Implementation Specification — InvoiceFlow AI (MVP)

**Document Version:** 1.4 (Step 6 Final Figma Review & Developer Handoff)  
**Phase 6 Handoff Suite:** [FIGMA-HANDOFF.md](FIGMA-HANDOFF.md) | [FRONTEND-COMPONENT-MAP.md](FRONTEND-COMPONENT-MAP.md) | [FRONTEND-API-MAPPING.md](FRONTEND-API-MAPPING.md) | [FRONTEND-IMPLEMENTATION-PLAN.md](FRONTEND-IMPLEMENTATION-PLAN.md)  
**Target Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 (`@tailwindcss/vite`) + shadcn/ui (`new-york`) + Lucide (`lucide-react`) + Recharts (`recharts`)  
**Approved Visual Direction:** Hybrid — **Direction 1 (Precision Ledger)** overall workspace & data discipline + **Direction 3 (Warm Advisory)** 3-step guided invoice review workflow  
**Approved Brand Identity:** **Concept 02 — Stream Fold** (`BrandMark` `48×48` 3-plane vector mark + `Geist` SemiBold wordmark; `#0F172A` Slate + `#1D4ED8` Cobalt / `#60A5FA` dark accent; [Final Guidelines Section](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=59-439))  
**Figma Master File:** [InvoiceFlow AI — MVP Design System & Screens](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7)  
**Source References:** [BRAND-GUIDELINES.md](BRAND-GUIDELINES.md) | [DESIGN-TOKENS.md](DESIGN-TOKENS.md) | [API_CONTRACT.md](API_CONTRACT.md) | [DATABASE_DESIGN.md](DATABASE_DESIGN.md) | [SCREEN-INVENTORY.md](SCREEN-INVENTORY.md) | [SECURITY.md](SECURITY.md) | [AGENTS.md](../AGENTS.md)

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
| **Authentication & User Workspaces** | Single-passcode `M-01 Operator Sign-In` did not support registration, password rotation, reset flow, or per-user workspace isolation. | Replaced passcode dialog with **`A-01 / Sign In`**, **`A-02 / Create Account`**, **`A-03 / Forgot Password`**, **`A-04 / Reset Password`**, **`A-05 / Profile & Security Settings`**, and mobile **`R-05`–`R-06`**. Updated `AppShell` TopContextBar to `Private Workspace · <User>` + `Profile` + `Sign Out` and separated `/api/v1/demo/*` from protected user endpoints. |
| **Brand Identity & Logo System** | Placeholder `"IF"` badge and generic blue file icon stood in across `Cover`, `SidebarNav`, desktop sidebars, `A-01`/`A-02`, and mobile `R-04`/`R-05`. | Explored 6 custom vector concepts in `00 — Brand Identity Exploration` (`37:12`), evaluated across 8 criteria (`45:296`), and promoted **Concept 02 — Stream Fold** (`74/80`, `9.3/10`) to `BrandMark` (`48:382`) & `BrandWordmark` (`48:422`) in `02 — Components`, replacing every Cover, Sidebar, Auth (`A-01..A-05`), and Mobile (`R-04`, `R-05`) placeholder. |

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
| `brand/primary` | `#1D4ED8` | `--primary` / `--brand-primary` | Cobalt primary actions, active links, `Stream Fold` light accent |
| `brand/secondary` | `#0F172A` | `--brand-secondary` | Primary `Stream Fold` spine anchor & dark hero panels |
| `brand/dark-accent` | `#60A5FA` | `--brand-dark-accent` | `Stream Fold` mark & `AI` badge accent on `#0F172A` dark surfaces |
| `brand/hover` | `#1E40AF` | `--brand-hover` | Primary hover & active status ink |
| `brand/soft-bg` / `border` | `#EFF6FF` / `#BFDBFE` | `--brand-soft-bg` / `--ring` | Active nav background, focus ring (`3px` spread), `AI` wordmark pill |
| `status/success-{fg,bg,border}` | `#047857` / `#ECFDF5` / `#A7F3D0` | `--status-success-*` | Approved status, Math Passed, Success toast |
| `status/warning-{fg,bg,border}` | `#B45309` / `#FFFBEB` / `#FDE68A` | `--status-warning-*` | Warnings, Near Duplicate, `"Not detected (null)"` inputs |
| `status/danger-{fg,bg,border}` | `#B91C1C` / `#FEF2F2` / `#FECACA` | `--destructive` / `--status-danger-*` | Blocking errors, Rejected, Exact duplicate / HTTP errors |

### Typography & Tabular Numeral Rules
- **Brand Wordmark:** `Geist` (`600` SemiBold for `InvoiceFlow` with `-0.025em` tracking; `500` Medium for `AI` tag badge).
- **UI Sans:** `Inter` (`400`, `500`, `600`, `700`).
- **Financial & Audit Monospace:** `JetBrains Mono` (`400`, `500`, `700`) with CSS `font-variant-numeric: tabular-nums`.
- **Mandatory Formatting Rule:** Never parse money, quantities, or totals with JS `Number`/`float` for arithmetic display logic. Preserve backend `Decimal` strings (`"1250.00"`, `"2.0000"`) and render missing values (`null`) explicitly as `"Not detected (null)"` rather than `"0.00"`.

### Approved Brand Identity & Logo Asset Contract (**Concept 02 — Stream Fold**, Refined v1.0)
- **Visual Spec:** 3 solid geometric planes separated by uniform `4.5px` negative-space channels inside `[8..40]` optical bounds on a `48×48` integer `viewBox` (`constraints: SCALE` when resized).
- **Clear Space & Scaling:** Minimum digital mark size `16px × 16px` (`public/favicon.svg`), horizontal lockup min width `120px`; clear space `0.5 × mark height` on all sides.
- **Static Production Assets Generated (`frontend/src/assets/brand/` & `frontend/public/`):** `logo-primary.svg`, `logo-light.svg`, `logo-dark.svg`, `logo-stacked.svg`, `logo-symbol.svg`, `logo-monochrome.svg`, `favicon.svg`, `favicon.ico`, `app-icon-192.png`, `app-icon-512.png`, `og-image.png`.
- **Color Modes:**
  - **Light Canvas (`#FAF9F6` / `#FFFFFF`):** Slate Ink `#0F172A` + Cobalt `#1D4ED8`; `AI` pill uses `bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]`.
  - **Dark Canvas (`#0F172A`):** White `#FFFFFF` + Dark Accent `#60A5FA`; `AI` pill uses `bg-[#1E293B] border-[#334155] text-[#60A5FA]`.
  - **Monochrome (`1-Color Ink`):** All three paths solid `#000000` (light print/fax) or `#FFFFFF` (dark reversed).
- **Exact Canonical SVG (`viewBox="0 0 48 48"`, Light theme default):**

```xml
<svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M8 8H40L32.5 15.5H15.5V31.5L8 39V8Z" fill="#0F172A" />
  <path d="M20 20H36L40 27.5H20V20Z" fill="#1D4ED8" />
  <path d="M20 32H35L27.5 40H11.5L20 32Z" fill="#1D4ED8" />
</svg>
```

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

| **Responsiveness (`768px` & `390px`)** | `R-02` Mobile Review lacked tab access to `PDF`, `Audit Trail`, and `Raw AI JSON`; `R-03`/`R-04` cards needed distinct invoice rows. | Added `[Fields & Math] [PDF] [Audit (2)] [JSON]` segmented bar to `R-02` and populated distinct `seed.py` records in `R-03`/`R-04`, plus mobile auth/profile screens `R-05` & `R-06`. |
| Route / Overlay | Screen ID | Purpose | Auth & Workspace Scope | Primary Empty/Loading/Error UX |
|---|---|---|---|---|
| `/login` | `A-01` | User Sign In | Public -> stores `access_token` in app memory + `HttpOnly` refresh cookie + CSRF cookie | Uniform `401` invalid credential alert, `429` cooldown, `"Continue in Public Demo"` escape |
| `/register` | `A-02` | Self-Serve Create Account | Public -> registers `users` row + isolated empty workspace | Inline email/password rule checks (`>= 8` chars, letter+digit), `409` duplicate email banner |
| `/forgot-password` | `A-03` | Password Reset Request | Public (`POST /auth/forgot-password`) | Uniform anti-enumeration `200` confirmation panel + optional SMTP / dev outbox note |
| `/reset-password` | `A-04` | Consume Reset Token | Public (`?token=...`) -> sets password & revokes sessions | Invalid/expired `400` token recovery CTA (`-> /forgot-password`), success CTA (`-> /login`) |
| `/settings/profile` | `A-05` | Profile & Change Password | Protected User Workspace (`401` redirects to `/login`) | Profile save toast, warning notice on session invalidation, `Sign Out All Devices` confirmation |
| `/` | `S-01` | Executive Dashboard | Public Demo (`/demo/dashboard/summary`) or Auth User (`/dashboard/summary`) | KPI skeletons + `>2.5s` Render cold-start wake banner; empty CTA to Upload/Sample; inline Retry alert |
| `/invoices` | `S-02` | Invoice History & Queue | Public Demo (`/demo/invoices`) or Auth User (`/invoices`) | Table row skeletons; `"No matching filters"` reset CTA; server paginated sorting |
| `/invoices/:id` | `S-04` | Split-Screen Review, Correction & Details Workbench | Public Demo (`/demo/invoices/:id` + sessionStorage) or Auth User (`/invoices/:id`) | Split skeletons; `persisted_original_file=false` metadata & local file attach fallback (`GAP-05`); `404` isolation guard |
| `/audit` | `S-05` | Global Ledger Audit Log | Public Demo (`/demo/audit-events`) or Auth User (`/audit-events`) | Filter bar + chronological timeline skeletons; empty message; error retry |
| *Overlay* | `S-03` | Upload & Synthetic Sample Extraction Modal | Sample tab always available; Live Upload requires authenticated session (`-> /login` CTA otherwise) | Client `<=5 MB`/type precheck + 3-step stepper; explicit `409`/`413`/`415`/`422`/`429`/`504` alerts |
| *Overlay* | `M-02` | Duplicate Override Approval Confirmation | Auth User confirm + reason `>= 5` chars (or Sandbox commit in Demo) | Blocks submit until checkbox checked + `reason.trim().length >= 5` |
| *Overlay* | `M-03` | Rejection Reason Dialog | Auth User reason `>= 5` chars + permanent lock warning | Blocks submit until `reason.trim().length >= 5`; locks invoice on success |
| *Overlay* | `M-04` | CSV Export Options Dialog | `Summary` (`summary`) vs `Line Items` (`line_items`), inherits `/invoices` query filters | Formula-injection safe (`CWE-1236`) indicator; streams CSV or exports Demo Sandbox rows |
| `*` | — | Redirect or 404 Back-to-Dashboard Card | Any | Clean button to `/` |

---

## 5. Component Mapping (Figma -> Frontend React Architecture)

| Figma Component (`02 — Components`) | Target Frontend Module | Underlying Primitive / Library | Key Props & State Contract |
|---|---|---|---|
| `BrandMark` & `BrandWordmark` (`Stream Fold`) | `src/components/brand/BrandLogo.tsx`, `public/favicon.svg` | Inline SVG `viewBox="0 0 48 48"` + `Geist` SemiBold wordmark | `variant: "horizontal" \| "compact" \| "auth" \| "mark"`, `theme: "light" \| "dark" \| "mono"` |
| `SidebarNav` + `TopContextBar` | `src/components/layout/AppShell.tsx` | Custom Tailwind + `BrandLogo` (`variant="compact"`) + `lucide-react` (`LayoutDashboard`, `FileText`, `Clock`, `UserCog`) + shadcn `Button`, `Badge`, `DropdownMenu` | `mode` (`"demo" \| "user"`), `user`, `health`, `expiresAt`, `onOpenUpload()`, `onNavigateAuth()`, `onResetDemo()`, `onLogout()` |
| `AuthCardShell` + `PasswordInput` | `src/components/auth/AuthCardShell.tsx`, `src/components/common/PasswordInput.tsx` | `BrandLogo` (`variant="auth"`) + shadcn `Card`, `Input`, `Button`, `Alert`, `lucide-react` (`Eye`, `EyeOff`, `ShieldCheck`) | Centered Warm Alabaster layout, password reveal toggle, live strength rules checklist, anti-enumeration/error alert |
| `ModePill` | `src/components/common/ModePill.tsx` | shadcn `Badge` (`bg/status-warning` vs `brand/soft`) | `"demo" | "user"` |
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
| `GET /api/v1/auth/session`, `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` | `[READY]` | `AppShell`, `A-01`, `A-02`, `api.ts` | Access token held strictly in memory (never `localStorage`/`sessionStorage`); refresh token strictly in `HttpOnly; SameSite=Lax; Secure` cookie via same-origin `/api/*` Cloudflare Pages proxy; `api.ts` attaches `X-CSRF-Token` (handling `403 CSRF_VALIDATION_FAILED`) and uses a single-flight `401 -> POST /auth/refresh -> retry` lock so concurrent requests never trigger false refresh-reuse detection. |
| `GET / PATCH /api/v1/auth/profile`, `POST /auth/change-password`, `POST /auth/forgot-password`, `POST /auth/reset-password` | `[READY]` | `A-03`, `A-04`, `A-05` | Profile edit updates header display name immediately; `change-password` rotates memory access token & refresh cookie cleanly; `forgot-password` renders uniform anti-enumeration notice. |
| `GET /api/v1/demo/samples`, `POST /demo/extract-sample`, `POST /demo/validate-sandbox`, `GET /demo/dashboard/summary`, `GET /demo/invoices*`, `GET /demo/audit-events`, `GET /api/v1/demo/assets/{asset_key}` | `[READY]` | `S-01..S-05`, `R-02` | Public Demo routes read strictly synthetic `is_demo=true AND user_id IS NULL` rows + schema-validated `sessionStorage` Sandbox overlay (Reset confirmation protects unsaved visitor mutations). Notes: **`GAP-07`** (`/demo/extract-sample` sets `duplicate_status="none"`, `duplicate_details=[]`, so sandbox duplicate flags are evaluated client-side); **`GAP-08` `[RESOLVED]`** (`backend/app/demo/assets.py` serves valid deterministic PDF/PNG files for all 8 `seed.py` `demo_asset_key` values and 4 sample keys via `/demo/assets/{key}`, with `DocumentViewer` retaining a structured fallback for offline errors). |
| `POST /api/v1/invoices/upload` | `[READY]` | `S-03` | Requires authenticated Bearer access token (`401` otherwise) and stamps `user_id`. Holds uploaded `File` `ObjectURL` in route/context memory for `S-04` preview (`persisted_original_file=false`, **`GAP-05`**). |
| `GET /invoices/{id}`, `PATCH /{id}`, `POST /validate`, `/approve`, `/reject`, `DELETE /{id}`, `GET /audit-events` | `[READY]` | `S-04`, `S-04d/e/f/g`, `M-02`, `M-03` | Protected strictly by `user_id` ownership (`404` on foreign/demo UUIDs). `Approve` saves dirty changes first (`PATCH`) before `POST /approve`, checks blocking errors (`validation_status === "failed"` disables Approve), and routes `potential_duplicate` through `M-02`. In **Public Demo Mode**, interactive mutations update `sessionStorage` + call `/demo/validate-sandbox`. |
| `GET /api/v1/dashboard/summary` | `[READY]` | `S-01`, `R-04` | Enforces `is_demo = false AND user_id = current_user.id` partitioning & single-currency aggregation. |
| `GET /api/v1/invoices` | `[READY]` | `S-02`, `R-03` | Paginated/searchable/filterable list endpoint enforcing `user_id` partitioning; Public Demo uses `/demo/invoices` + client `sessionStorage` sandbox merge. |
| `GET /api/v1/invoices/export.csv` | `[READY]` | `S-02`, `M-04` | Declared before `GET /invoices/{invoice_id}` in FastAPI; strictly user-scoped, CWE-1236 formula-injection safe (`'`); Demo Sandbox exports sanitized CSV client-side. |
| `GET /api/v1/audit-events` | `[READY]` | `S-05` | Protected workspace-wide chronological audit feed scoped by `is_demo = false AND user_id = current_user.id` (Public Demo calls `/demo/audit-events`). |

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

## 8. Implementation Milestones & Phase 6 Review Summary

> Full step-by-step execution plan (`M2.1` through `M5`): see [FRONTEND-IMPLEMENTATION-PLAN.md](FRONTEND-IMPLEMENTATION-PLAN.md) and component/API mappings in [FRONTEND-COMPONENT-MAP.md](FRONTEND-COMPONENT-MAP.md) and [FRONTEND-API-MAPPING.md](FRONTEND-API-MAPPING.md).

| Milestone | Scope | Key Deliverables & Verification Gates |
|---|---|---|
| **M1 — Backend Auth Extension & Phase 7 Endpoints `[COMPLETED]`** | Implemented `0003_user_auth_workspaces`, `auth_service`, Argon2id + PyJWT + `HttpOnly` refresh cookies + CSRF (`CSRF_VALIDATION_FAILED`), strict `user_id` isolation & composite FKs across all services/routes, `/demo/*` routes, `/dashboard/summary`, `/invoices`, `/export.csv`, `/audit-events` | Full backend `pytest` + `ruff check .` passing against PostgreSQL 18 |
| **Step 6.7B & Pre-Dev Figma QA `[COMPLETED]`** | Finalized `Concept 02 — Stream Fold` SVGs & `public/` icons; aligned Figma auth copy (`Argon2id`, memory JWT + cookie proxy + `X-CSRF-Token`), semantic `S-03` sample colors, and all 4 Figma Flow Starting Points (`Page 2:96`) | Visual PNG inspection + complete handoff doc suite ([FIGMA-HANDOFF.md](FIGMA-HANDOFF.md)) |
| **M2.1–M2.3 — Foundation, Auth & AppShell (`A-01..A-05`, `S-01`, `S-05`)** | Design tokens in `index.css`, `decimal.ts`, Cloudflare Pages `functions/api/[[path]].ts` proxy, `AuthContext` single-flight `401` refresh + CSRF, `DemoSandboxContext`, Dashboard (`?currency=`) & Global Audit Log | `npx tsc --noEmit`, Vitest unit/auth/layout tests, `npm run build` |
| **M3.1–M3.2 — History (`S-02`), Export (`M-04`), Upload (`S-03`) & Workbench (`S-04`)** | Filter/pagination/CSV export (`CWE-1236`), upload validation (`<= 5MB`), `DocumentViewer` (`ObjectURL` + `GAP-05` local re-attach + `GAP-08` fallback), Direction 3 `ReviewStepHeader`, line-item editor, `M-02`/`M-03` modals, `S-04b..g` state views | Component + workflow tests (`409` terminal lock, `M-02`/`M-03` validation, sandbox isolation) |
| **M4–M5 — Accessibility, E2E QA & Cloudflare/Render Deployment** | Keyboard/contrast audit across Desktop (`1440px`), Tablet (`768px`), Mobile (`390px`), live FastAPI E2E smoke test, GitHub Actions CI & Cloudflare Pages <-> Render <-> Neon verification | `npx tsc --noEmit`, `npm test`, `npm run build`, green CI & live deploy check |
