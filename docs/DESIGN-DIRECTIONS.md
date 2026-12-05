# Visual Design Exploration — InvoiceFlow AI

**Phase:** 3 — Visual Design Directions (Awaiting Selection Prior to High-Fidelity Figma Build)  
**Target Product Archetype:** Professional B2B Financial & Accounting SaaS  
**Mandated Frontend Stack:** React + TypeScript + Vite + Tailwind CSS + shadcn/ui + Lucide + Recharts

> **Design Rule:** All three directions strictly use `tabular-nums` for financial quantities, unit prices, and monetary totals, distinguish `null` from `0.00`, separate blocking errors from non-blocking warnings, and implement explicit loading, empty, success, and error states.

---

## Side-by-Side Comparison Matrix

| Dimension | Direction 1: **Precision Ledger** | Direction 2: **Auditor's Cockpit** | Direction 3: **Warm Advisory** |
| :--- | :--- | :--- | :--- |
| **Visual Benchmark** | Stripe Dashboard, Mercury, Ramp | Linear, Brex, Puzzle ERP | Gusto, Modern Xero, Notion Business |
| **Shell Architecture** | Slim fixed light sidebar (`228px`) + crisp `52px` top bar | Collapsible **dark obsidian** rail (`216px` / `64px`) + `48px` command bar | **Top-navigation bar (`64px`)**, zero left sidebar (100% content width) |
| **Primary Mood** | Editorial Swiss financial clarity | High-density power-bookkeeper workstation | Calm, approachable SMB collaboration portal |
| **Canvas & Surface** | Warm Alabaster `#FAF9F6` / Pure White `#FFFFFF` | Cool Zinc `#F8FAFC` + Dark Obsidian `#090D16` rail/viewer | Warm Linen `#F7F5F2` / Soft Ivory `#FFFFFF` |
| **Brand Primary** | Deep Slate Ink `#0F172A` + Cobalt `#1D4ED8` | Emerald Signal `#059669` + Carbon `#0F172A` | Deep Forest `#14532D` + Sage Accent `#15803D` |
| **Typography** | `Inter` + `JetBrains Mono` | `Plus Jakarta Sans` + `Inter` + `IBM Plex Mono` | `DM Sans` + `Inter` + `Geist Mono` |
| **Table Density** | Balanced (`48px` rows, hairline dividers) | High-density spreadsheet (`38px` rows, sticky header) | Spacious card-rows (`56px` rows, vendor monograms) |
| **Review Split Layout** | `48% / 52%` light neutral PDF stage + sticky validation top strip | `45% / 55%` **dark-surround PDF stage** (`#111827`) + Variance Ledger table | `50% / 50%` full-bleed workbench + 3-step guided header |

---

## Direction 1: "Precision Ledger" (Swiss Editorial Treasury)

### Design Philosophy
Inspired by modern fintech treasury platforms like **Mercury** and **Stripe**, *Precision Ledger* removes visual clutter in favor of razor-sharp typographic hierarchy, `1px` structural hairline borders (minimal shadows), and calm neutral surfaces where semantic red/amber/emerald status badges immediately command attention only when human action is required.

### Typography
- **UI & Headings:** `Inter` (`600` semi-bold headings with `-0.02em` tracking; `14px` body, `12px` uppercase muted labels with `+0.04em` tracking).
- **Financial & Identifiers:** `JetBrains Mono` (`tabular-nums`, `font-variant-numeric: tabular-nums`) for all invoice numbers, amounts, unit prices, SHA-256 prefixes, and raw JSON payloads.

### Color Palette
- **App Canvas:** `#FAF9F6` (Warm Alabaster)
- **Card / Panel Surface:** `#FFFFFF` with `1px solid #E2E8F0`
- **Sidebar Rail:** `#F3F4F6` with active pill `#FFFFFF` + `#0F172A` text
- **Primary Ink:** `#0F172A` | **Secondary Text:** `#475569` | **Muted:** `#64748B`
- **Primary Action:** `#1D4ED8` (Cobalt) hover `#1E40AF`
- **Semantic Statuses:**
  - *Approved / Passed:* `#047857` text on `#ECFDF5` border `#A7F3D0`
  - *Warning / Potential Duplicate:* `#B45309` text on `#FFFBEB` border `#FDE68A`
  - *Blocking Error / Rejected:* `#B91C1C` text on `#FEF2F2` border `#FECACA`
  - *Pending Review:* `#1E40AF` text on `#EFF6FF` border `#BFDBFE`

### Application Shell & Navigation
- Slim `228px` fixed left sidebar (`Dashboard`, `Invoices`, `Audit Log`) anchored by a clean **Workspace Mode Card** at the bottom (`Demo Sandbox` + `Reset` or `Operator Workspace` + `Sign Out`).
- Top `52px` context header displaying breadcrumb path, passive backend health/cold-start pill, and primary `+ Upload / Try Sample` button.

### Dashboard Composition
- Asymmetric 12-column grid:
  1. **Row 1:** 4 equal hairline KPI cards (`Total Invoices`, `Pending Review`, `Approved Spend`, `Flagged Issues`) + top-right currency pill (`USD` / `EUR`).
  2. **Row 2:** `8 cols` Monthly Spend Recharts Area/Bar visualization + `4 cols` **Needs Attention** triage list with direct `Review →` links.
  3. **Row 3:** `6 cols` Status Breakdown Donut + `6 cols` Top Vendors horizontal bar chart.

### Data Table Design
- `48px` row height, subtle hover surface `#F8FAFC`, right-aligned monospace totals, stacked status + validation pill indicators (`Passed` / `Math Error` / `Duplicate`), and explicit column sorting chevrons.

### Invoice Review Experience
- `48% / 52%` desktop split pane:
  - **Left:** Cool neutral document stage (`#F1F5F9`) framing PDF pages or the `"Original File Not Persisted"` privacy state card.
  - **Right:** Sticky top validation summary bar (collapsible error list with `Expected / Actual / Δ` pills) above clean 2-column form inputs (`null` inputs styled with subtle dashed outline + `"Not detected"` tag) and inline editable line-item table.

### Component Styling
- `8px` (`rounded-lg`) card corners, `6px` (`rounded-md`) inputs/buttons, `1px` crisp borders, zero heavy blur or gradient fluff.

### Advantages & Disadvantages
- **Advantages:** Effortless readability for both SMB owners and portfolio reviewers; feels authentically institutional like Stripe/Mercury; scales cleanly to mobile breakpoints.
- **Disadvantages:** Shows ~12–14 rows per viewport on desktop rather than ultra-dense 25+ row ERP density.

---

## Direction 2: "Auditor's Cockpit" (High-Density Carbon & Emerald Workstation)

### Design Philosophy
Engineered like **Linear** meets **Brex** for professional bookkeepers who live inside an AP queue all day. Combines a razor-focused **dark obsidian navigation rail and document theater** (`#090D16` / `#111827`) with a bright, crisp cool-zinc data editing canvas (`#F8FAFC` / `#FFFFFF`) so white PDF invoices stand out visually while long editing sessions minimize eye strain.

### Typography
- **Headings:** `Plus Jakarta Sans` (`600`/`700`, compact geometric clarity).
- **UI Body & Forms:** `Inter` (`13px` dense operational UI scale).
- **Numbers, Deltas & IDs:** `IBM Plex Mono` (`tabular-nums`) for line-item math, expected vs. actual variance columns, and audit diffs.

### Color Palette
- **Navigation Rail & PDF Theater:** `#090D16` (Obsidian) / `#111827` (Carbon Slate)
- **Main Workspace Canvas:** `#F8FAFC` | **Surface:** `#FFFFFF` (`1px solid #CBD5E1`)
- **Primary Ink:** `#0F172A` | **Muted:** `#64748B`
- **Primary Action:** `#059669` (Emerald Signal) hover `#047857` (reinforces accounting verification/approval precision)
- **Semantic Statuses:**
  - *Passed / Approved:* `#059669` / `#D1FAE5`
  - *Warning / Near-Duplicate:* `#D97706` / `#FEF3C7`
  - *Blocking Error / High Duplicate:* `#DC2626` / `#FEE2E2`
  - *Pending Review:* `#4F46E5` / `#EEF2FF`

### Application Shell & Navigation
- Collapsible left dark rail (`216px` expanded, `64px` icon-only rail) maximizing screen real estate on 13" laptops during split-screen invoice reviews.
- Compact `48px` top command bar featuring workspace mode lock pill (`Demo` / `Operator`), quick-search/filter trigger, and `+ Upload Invoice` CTA.

### Dashboard Composition
- **Unified Telemetry Strip:** Single horizontal 4-segment KPI bar separated by vertical hairlines (high information density, minimal vertical height).
- **Exception-First Layout:** Top half pairs **Flagged Exceptions & Duplicates Table** (`6 cols`) directly beside **Monthly Approved Spend Velocity** (`6 cols`), followed by compact Status & Vendor cards below.

### Data Table Design
- `38px` compact spreadsheet-style rows with sticky `thead`, monospace invoice IDs, dedicated `Math Δ` column (showing `$0.00` green check or `-$50.00` red badge directly in the table!), and crisp active-row focus outline.

### Invoice Review Experience
- **Left (`45%`):** Dark carbon PDF theater (`#111827`) with floating dark pill toolbar (`Zoom -/+`, `Fit Width`, `Page 1/2`, `SHA-256`).
- **Right (`55%`):** Features a signature **Reconciliation Ledger Card** at the top comparing `Line Items Sum | Subtotal | Tax | Discount | Expected Total | Extracted Total | Variance Δ` in one glanceable row, followed by compact 3-column metadata grid and Excel-feel editable line-item grid.

### Component Styling
- Tight `6px` (`rounded-md`) radii, crisp `1px` borders, subtle `2px` left semantic accent stripe on validation/duplicate callout cards.

### Advantages & Disadvantages
- **Advantages:** Unmatched workflow speed for accountants and auditors; variance ledger table makes deterministic validation the hero feature; dark PDF backdrop improves document contrast.
- **Disadvantages:** Higher density and dark/light contrast split feel more "power-tool" than soft consumer-friendly SMB software.

---

## Direction 3: "Warm Advisory" (Human-Centered Modern Practice Portal)

### Design Philosophy
Inspired by **Gusto**, **Modern Xero**, and **Notion**, *Warm Advisory* makes AI accounting feel calm, transparent, and trustworthy for small-business founders and advisory bookkeepers. It trades a permanent sidebar for a **full-width top-navigation shell**, pairing warm stone/linen surfaces (`#F7F5F2`) and deep forest-sage accents (`#14532D`) with plain-language explanations around every AI extraction and accounting rule.

### Typography
- **Headings:** `DM Sans` (`600`/`700`, warm humanist geometry).
- **Body:** `Inter` (`14px` comfortable reading line-height `1.5`).
- **Monetary & IDs:** `Geist Mono` (`tabular-nums`) for clean financial alignment.

### Color Palette
- **App Canvas:** `#F7F5F2` (Warm Linen)
- **Card Surface:** `#FFFFFF` (`1px solid #E7E5E4`, Warm Stone border)
- **Top Navigation Surface:** `#FFFFFF` with `1px solid #E7E5E4` bottom divider
- **Primary Action:** `#14532D` (Deep Forest) hover `#166534`
- **Secondary Accent:** `#0D9488` (Teal) for AI extraction indicators
- **Semantic Statuses:**
  - *Approved / Passed:* `#15803D` on `#F0FDF4` border `#BBF7D0`
  - *Warning / Duplicate:* `#B45309` on `#FEFCE8` border `#FDE047`
  - *Blocking Error / Rejected:* `#BE123C` (Rose Crimson) on `#FFF1F2` border `#FECDD3`

### Application Shell & Navigation
- **Zero-Sidebar Top Bar (`64px`):** Brand mark left, segmented primary tabs center-left (`Dashboard`, `Invoices`, `Audit Log`), right-aligned **Mode Pill** (`Public Demo` / `Operator`) + `Reset Demo` + `+ Upload Invoice` button.
- Frees 100% of horizontal width (`1440px`) for wide tables and spacious split-screen review!

### Dashboard Composition
- **Contextual Workspace Header:** Personalized mode summary (`"3 invoices awaiting review · 1 math discrepancy flagged"` + currency selector).
- **3 Hero Rounded KPI Cards** (`Pending Review`, `Approved Spend`, `Flagged Issues`) + **"Needs Your Decision" Action Cards** showing human-readable explanations (*"Apex Freight total is off by $50.00"*) above clean Recharts spend and vendor breakdown charts.

### Data Table Design
- Spacious `56px` soft-bordered rows with vendor initial monogram badges (`NC`, `AF`, `CS`), plain-English issue subtitles underneath status pills, and explicit `"Review Invoice"` outline buttons.

### Invoice Review Experience
- Full-bleed horizontal header hosts a **3-Step Guided Progress Strip** (`1. Inspect Source → 2. Verify Math & Duplicates → 3. Approve / Reject`) right above a balanced `50% / 50%` split workbench.
- Warm helper tooltips explain why `null` differs from `$0.00` and why blocking validation errors lock the **Approve** button until resolved.

### Component Styling
- Generous `12px` (`rounded-xl`) card radii, `8px` (`rounded-lg`) buttons/inputs, subtle warm elevation (`0 1px 2px rgba(28, 25, 23, 0.04)`).

### Advantages & Disadvantages
- **Advantages:** Warmest, most accessible UX for non-accountant SMB owners and portfolio evaluators; full-width top-nav gives the Split-Screen Review Workbench maximum horizontal breathing room.
- **Disadvantages:** Top-nav scales less well if Phase 2 adds 10+ navigation sections; larger row height fits fewer invoices above the fold on `/invoices`.

---

## Recommendation & Decision Prompt

- **If prioritizing classic fintech elegance and universal clarity:** Choose **Direction 1 (Precision Ledger)**.
- **If prioritizing maximum accounting speed, variance visibility, and dark-backdrop PDF reading:** Choose **Direction 2 (Auditor's Cockpit)**.
- **If prioritizing SMB warmth and maximum horizontal split-screen width:** Choose **Direction 3 (Warm Advisory)**.

> **Next Step:** Confirm which direction (`Direction 1`, `Direction 2`, or `Direction 3` — or a specific hybrid tweak) you approve before proceeding to high-fidelity Figma creation per [FIGMA-IMPLEMENTATION-PLAN.md](FIGMA-IMPLEMENTATION-PLAN.md).
