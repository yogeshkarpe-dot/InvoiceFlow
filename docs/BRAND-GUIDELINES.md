# Brand Identity Guidelines — InvoiceFlow AI

**Version:** 1.0 (Finalized Brand Standard — Concept 02: *Stream Fold*)  
**Figma Master File:** [InvoiceFlow AI — Brand Identity & UI System](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7)  
**Final Brand Section in Figma:** [00B — Final Brand Identity & Guidelines (Stream Fold)](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=59-439)  
**Design Tokens Specification:** [DESIGN-TOKENS.md](DESIGN-TOKENS.md) | **Frontend Spec:** [FRONTEND_SPEC.md](FRONTEND_SPEC.md)

---

## 1. Brand Positioning & Personality

**InvoiceFlow AI** brings deterministic financial rigor to intelligent accounts payable automation. It bridges raw AI document extraction (Google Gemini structured output) with strict accounting verification (Decimal arithmetic reconciliation, duplicate detection, and append-only auditability) for controllers, accountants, bookkeepers, and finance operations teams.

### Core Brand Attributes
- **Intelligent:** Automation works quietly in the background without gimmicky sparkles, robots, or neural metaphors.
- **Precise:** Sharp orthogonal/45-degree geometry mirrors tabular numeric alignment and strict math verification.
- **Reliable & Trustworthy:** High-contrast Swiss typography and restrained ink hierarchy prioritize legibility over decoration.
- **Minimal & Efficient:** Zero visual noise; brand accents harmonize cleanly alongside semantic financial exception indicators.

---

## 2. Logo Concept & Rationale (*Stream Fold*)

The approved **Stream Fold** symbol consists of three cleanly separated geometric planes inside a `48 × 48` master coordinate space (`[8, 8]` to `[40, 40]` optical core):

- **Left/Top Spine (`#0F172A` Deep Slate Ink):** An anchored L-shaped structural fold representing an immutable ledger sheet and persistent audit foundation.
- **Middle Hinge Plane (`#1D4ED8` Cobalt):** A forward-sheared flow bar bridging intake document parsing with structured verification.
- **Lower Base Plane (`#1D4ED8` Cobalt):** A slightly grounded base beam (`8px` anchor weight) representing reconciled line-item totals locked into ledger memory.
- **Negative-Space Channels (`4.5px` uniform gaps):** Strict architectural channels prevent ink bleed at `16px` favicon dimensions and guarantee unmistakable silhouette clarity in 1-color monochrome.

---

## 3. Logo Variations & Asset Inventory

All horizontal and stacked SVG wordmarks export text glyphs (`Geist SemiBold` `-2.5%` tracking + `Geist Medium` `AI` badge) as pre-outlined pure vector `<path>` geometry so brand lockups never fall back to system fonts when rendered inside `<img>` tags, README previews, or transactional HTML views.

| File Path | Intrinsic Dimensions | Usage Context | Theme / Surface |
|---|---|---|---|
| `frontend/src/assets/brand/logo-primary.svg` | `183 × 32` | Default horizontal full-color lockup | `#FAF9F6` Warm Alabaster, `#FFFFFF` Pure White |
| `frontend/src/assets/brand/logo-light.svg` | `183 × 32` | Light-surface UI headers, cover banners, printable headers | Light backgrounds (`#FFFFFF`, `#F3F4F6`, `#FAF9F6`) |
| `frontend/src/assets/brand/logo-dark.svg` | `183 × 32` | Inverted lockup with Sky-Cobalt `#60A5FA` fold & `AI` badge | Dark surfaces (`#0F172A`, `#090D16`, `#111827`) |
| `frontend/src/assets/brand/logo-stacked.svg` | `127 × 73` | Centered splash cards, narrow square tiles, showcase headers | `#FAF9F6` / `#FFFFFF` |
| `frontend/src/assets/brand/logo-symbol.svg` | `48 × 48` | Compact emblem for mobile drawers, empty states, collapsed chrome | `#FAF9F6` / `#FFFFFF` |
| `frontend/src/assets/brand/logo-monochrome.svg` | `173 × 30` | Single-ink `#000000` print headers, invoices, stamps, low-color media | Plain white or mono paper surfaces |
| `frontend/public/favicon.svg` | `48 × 48` | Adaptive browser tab icon (`prefers-color-scheme: light / dark`) | All modern desktop & mobile browsers |
| `frontend/public/favicon.ico` | `16 / 32 / 48` | Legacy ICO container (`#FFFFFF` rounded plate + Slate/Cobalt mark) | Legacy browsers, bookmarks, OS pinned tabs |
| `frontend/public/app-icon-192.png` | `192 × 192` | Android / Web App Manifest standard tile (`#0F172A` Slate + White/`#60A5FA`) | Home screens, PWAs, mobile launchers |
| `frontend/public/app-icon-512.png` | `512 × 512` | High-DPI PWA splash & installable app icon | High-density launchers & app stores |
| `frontend/public/og-image.png` | `1200 × 630` | Social sharing & link unfurl preview card | OpenGraph (`og:image`), Twitter/X, LinkedIn, Slack |

---

## 4. Clear Space & Minimum Size Rules

- **Built-In Padding:** Inside the `48 × 48` viewBox, artwork occupies `[8, 8]` to `[40, 40]` (`8px` built-in margin per side).
- **Clear Space (`0.5x` Rule):** Maintain external breathing room equal to at least **`0.5 × mark height`** on all four sides (`24px` around a `48px` symbol, `16px` around a `32px` wordmark lockup). No border, button, badge, or sibling text may intrude inside this zone.
- **Symbol-to-Wordmark Spacing:** At `32px` mark height (`BrandWordmark Horizontal`), maintain `8px–10px` optical separation (`22px` Compact Nav uses `8px` gap).
- **Minimum Usable Sizes:**
  - Standalone Symbol: **`16px × 16px`** digital (`8mm` print).
  - Horizontal Wordmark (`logo-primary.svg`): **`120px`** total width (`>= 21px` tall).
  - Stacked Wordmark (`logo-stacked.svg`): **`96px`** total width.

---

## 5. Incorrect Usage ("Don'ts")

1. **Never stretch or compress** horizontally or vertically (always preserve `SCALE` / `viewBox` aspect ratio).
2. **Never apply gradients, drop glows, bevel filters, or neon shadows** onto the `Stream Fold` planes.
3. **Never attach AI clichés** (sparkles, stars, robot heads, brains, or circuit traces) to or near the logo.
4. **Never place the Light mark (`#0F172A`) on dark (`#0F172A` / `#09090B`) backgrounds** — always switch to `logo-dark.svg` (`#FFFFFF` + `#60A5FA`).
5. **Never crop or tightly frame** the mark inside a container smaller than the `[8..40]` safe padding / `0.5x` clear zone.
6. **Never recolor the brand mark with semantic status hues** (`#047857` Emerald, `#B45309` Amber, `#B91C1C` Crimson), which are strictly reserved for invoice validation, approval, duplicate, and error states.

---

## 6. Color System & Semantic Separation

| Role | Token | Hex | Contrast & Usage |
|---|---|---|---|
| **Brand Secondary / Primary Ink** | `brand/secondary` (`text/primary`) | `#0F172A` | Primary Spine of Stream Fold mark, headings, `InvoiceFlow` wordmark (`17.1:1` on `#FAF9F6`) |
| **Brand Primary** | `brand/primary` | `#1D4ED8` | Flow & Base planes of Stream Fold mark, primary CTA buttons, active links |
| **Brand Dark Accent** | `brand/dark-accent` | `#60A5FA` | Stream Fold fold planes & `AI` badge on `#0F172A` dark surfaces (`>= 7.5:1` on `#0F172A`) |
| **Brand Soft Surface / Ring** | `brand/soft-bg` / `brand/soft-border` | `#EFF6FF` / `#BFDBFE` | Active sidebar pill fill, `AI` wordmark tag backdrop, `Focus/Ring-Cobalt` |
| **App Canvas & Surface** | `bg/canvas` / `bg/surface` | `#FAF9F6` / `#FFFFFF` | Warm Alabaster viewport paper (`#FAF9F6`), crisp bordered cards (`#FFFFFF`) |
| **Navigation Rail** | `bg/sidebar` | `#F3F4F6` | Fixed `228px` desktop left navigation rail |
| **Semantic Success (Distinct)** | `status/success-{fg,bg,border}` | `#047857` / `#ECFDF5` / `#A7F3D0` | Approved invoices, Math Passed badges — **never used on logo mark** |
| **Semantic Warning (Distinct)** | `status/warning-{fg,bg,border}` | `#B45309` / `#FFFBEB` / `#FDE68A` | Non-blocking warnings, Near Duplicate, `"Not detected (null)"` inputs |
| **Semantic Danger (Distinct)** | `status/danger-{fg,bg,border}` | `#B91C1C` / `#FEF2F2` / `#FECACA` | Blocking validation errors, Rejected invoices, `4xx`/`5xx` API alerts |
| **Semantic Info (Distinct)** | `status/info-{fg,bg,border}` | `#1E40AF` / `#EFF6FF` / `#BFDBFE` | Pending Review status, informational system hints |

---

## 7. Typography System

- **Brand Wordmark Face — `Geist` (`SemiBold` `600` / `Medium` `500`):** Used strictly for the `InvoiceFlow AI` logo lockup (`-0.025em` tracking on `InvoiceFlow`; `+0.04em` on `AI` tag). Never used for body tables or accounting forms.
- **Application UI Face — `Inter` (`400`, `500`, `600`, `700`):** Used for all navigation, headings (`-0.02em` tracking on display/H1), labels, alerts, forms, and descriptions.
- **Financial & Ledger Monospace — `JetBrains Mono` (`400`, `500`, `700`):** Used with `font-variant-numeric: tabular-nums` across monetary figures, quantities, unit prices, SHA-256 checksums, invoice IDs, and tolerance deltas (`±$0.02`). Monetary values are preserved verbatim from backend `Decimal` strings (`null` displayed explicitly as `"Not detected (null)"`).

---

## 8. Iconography & Illustration Principles

- **Iconography:** Pair the solid geometric **Stream Fold** brand emblem exclusively with `lucide-react` stroke icons (`1.5px`–`2px` uniform weight, rounded caps). Do not use multi-tone or filled decorative icons alongside navigation items.
- **Illustration Principles:** Keep empty states, cold-start loading panels, and privacy metadata cards (`persisted_original_file=false`) strictly editorial and utility-focused — small `20px–28px` monochrome or light **Stream Fold** emblem + concise instructional copy + explicit action CTA (`Upload Invoice`, `Try Sample`, `Reset Filters`). Avoid whimsical cartoons, isometric scenes, or heavy backdrop illustrations.

---

## 9. Application Branding Guidelines

- **Application Sidebar (`228px` Desktop / Profile Rail):** Anchor `BrandWordmark` (`Compact-Nav` · `22px` mark + `16px` `Geist SemiBold`) in the top padding header (`16px` top, `12px` horizontal) across `S-01`, `S-02`, `S-04`, `S-05`, and `A-05`.
- **Auth Surfaces (`/login`, `/register`, `/forgot-password`, `/reset-password`):** Use `BrandWordmark` (`Auth-Header` · `28px` mark + `19px` `Geist SemiBold`) above headline copy in `A-01`–`A-04` and stacked mobile `R-05`.
- **Mobile & Tablet Navigation:** Use `Compact-Nav` inside `R-04` mobile top bar and a `20px` `BrandMark` next to drawer controls in `R-01` tablet review; keep sub-detail drilldowns (`R-02`, `R-03`, `R-06`) focused on back-navigation and document ID breadcrumbs.
- **Cold-Start & Empty States:** Display subtle `20px` `BrandMark` alongside `EmptyQueue` prompts without distracting from primary recovery controls.
