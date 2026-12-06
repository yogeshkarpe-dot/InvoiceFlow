# Design Tokens Specification — InvoiceFlow AI (MVP)

**Version:** 1.0 (Aligned with Concept 02 — *Stream Fold* & Hybrid Precision Ledger / Warm Advisory UI)  
**Figma Collections:** `Primitives`, `Semantic Colors`, `Spacing & Radii` + `TextStyles` + `EffectStyles` ([Master File](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7))  
**Target Stack:** Tailwind CSS v4 (`@tailwindcss/vite` `@theme inline`) + shadcn/ui (`new-york`)  
**Related Docs:** [BRAND-GUIDELINES.md](BRAND-GUIDELINES.md) | [FRONTEND_SPEC.md](FRONTEND_SPEC.md)

---

## 1. Primitive & Semantic Color Tokens

Brand identity tokens (`brand/*`) are intentionally isolated from semantic workflow statuses (`status/*`) so brand surfaces never conflict with accounting error, warning, or approval signals.

### Brand Colors
| Figma Variable | CSS Custom Property | Light Mode Value | Usage |
|---|---|---|---|
| `brand/primary` (`cobalt/700`) | `--primary` / `--brand-primary` | `#1D4ED8` | Primary CTAs, active nav accent, Stream Fold Flow/Base planes |
| `brand/secondary` (`slate/900`) | `--brand-secondary` | `#0F172A` | Primary Stream Fold anchor spine, dark hero cards (`#0F172A`) |
| `brand/dark-accent` (`cobalt/400`) | `--brand-dark-accent` | `#60A5FA` | Stream Fold fold planes & `AI` badge on `#0F172A` dark surfaces |
| `brand/hover` (`cobalt/800`) | `--brand-hover` | `#1E40AF` | Primary CTA hover & active cobalt ink |
| `brand/soft-bg` (`cobalt/50`) | `--brand-soft-bg` | `#EFF6FF` | Active sidebar item pill, light `AI` wordmark pill fill |
| `brand/soft-border` (`cobalt/200`) | `--brand-soft-border` | `#BFDBFE` | Wordmark `AI` tag hairline, cobalt focus indicator ring |

### Surfaces & Backgrounds
| Figma Variable | CSS Custom Property | Hex Value | Usage |
|---|---|---|---|
| `bg/canvas` (`alabaster/50`) | `--background` / `--bg-canvas` | `#FAF9F6` | Main application canvas (Warm Alabaster, Direction 1) |
| `bg/surface` (`white/100`) | `--card` / `--bg-surface` | `#FFFFFF` | Elevated cards, workbench panels, dialogs, top context bar |
| `bg/sidebar` (`slate/100`) | `--bg-sidebar` | `#F3F4F6` | Fixed `228px` desktop left navigation rail |
| `bg/muted` (`slate/50`) | `--muted` / `--bg-muted` | `#F1F5F9` | Table headers (`TableHeader`), tab tracks, disabled button backgrounds |
| `bg/subtle` (`slate/25`) | `--bg-subtle` | `#F8FAFC` | Hover table rows, readonly metadata panels |
| `bg/advisory-warm` (`warm/50`) | `--bg-advisory-warm` | `#FDF8F6` | Direction 3 guided 3-step review bar, security advisory notices |

### Text & Borders (WCAG 2.1 AA Verified)
| Figma Variable | CSS Custom Property | Hex Value | Contrast Guarantee |
|---|---|---|---|
| `text/primary` (`slate/900`) | `--foreground` / `--text-primary` | `#0F172A` | `17.1:1` on `#FAF9F6`, `19.3:1` on `#FFFFFF` |
| `text/secondary` (`slate/600`) | `--muted-foreground` / `--text-secondary` | `#475569` | `7.05:1` on `#F1F5F9`, `7.58:1` on `#FFFFFF` (safe for table headers & disabled controls) |
| `text/muted` (`slate/500`) | `--text-muted` | `#64748B` | `4.76:1` on `#FFFFFF` / `#FAF9F6` only (never used on `#F1F5F9`) |
| `text/inverse` (`white/100`) | `--primary-foreground` / `--text-inverse` | `#FFFFFF` | On `#1D4ED8` (`6.7:1`) and `#0F172A` (`19.3:1`) |
| `border/default` (`slate/200`) | `--border` / `--border-default` | `#E2E8F0` | Primary `1px` card, divider & panel borders |
| `border/strong` (`slate/300`) | `--border-strong` / `--input` | `#CBD5E1` | Input outlines, PDF stage framing |
| `border/warm` (`warm/100`) | `--border-warm` | `#F5EBE6` | Warm advisory container framing |

### Semantic Status Colors (Distinct from Brand Tokens)
| Figma Variable | CSS Custom Properties | Foreground / Background / Border | Semantic Usage |
|---|---|---|---|
| `status/success-*` | `--status-success-{fg,bg,border}` | `#047857` / `#ECFDF5` / `#A7F3D0` | `Approved`, `Math Passed` |
| `status/warning-*` | `--status-warning-{fg,bg,border}` | `#B45309` / `#FFFBEB` / `#FDE68A` | Non-blocking warnings, `Potential Duplicate`, `"Not detected (null)"` inputs |
| `status/danger-*` | `--destructive` / `--status-danger-*` | `#B91C1C` / `#FEF2F2` / `#FECACA` | Blocking errors, `Rejected`, Exact Duplicate / API errors |
| `status/info-*` | `--status-info-{fg,bg,border}` | `#1E40AF` / `#EFF6FF` / `#BFDBFE` | `Pending Review`, neutral workflow cues |

---

## 2. Typography Tokens

| Figma Text Style | Family | Size / Line-Height | Weight & Tracking | Role |
|---|---|---|---|---|
| `Brand/Wordmark` | `Geist` | `20px / 26px` | `600` (`-0.025em`) | Logo lockup only (`AI` pill in `Geist` `500`, `+0.04em`) |
| `Display/PageTitle` | `Inter` | `24px / 32px` | `600` (`-0.02em`) | Page & modal headers |
| `Heading/Section` | `Inter` | `18px / 26px` | `600` (`-0.015em`) | Section headers & workbench titles |
| `Heading/Card` | `Inter` | `15px / 22px` | `600` | Card headings |
| `Body/Base` | `Inter` | `14px / 20px` | `400` | Primary prose & alerts |
| `Body/Medium` | `Inter` | `14px / 20px` | `500` | Navigation & interactive labels |
| `Body/Compact` | `Inter` | `13px / 18px` | `400` | Dense ledger table rows & inputs |
| `Label/Small` | `Inter` | `12px / 16px` | `500` (`+0.04em` uppercase meta) | Field labels & table column headers |
| `Caption/XS` | `Inter` | `11px / 16px` | `400` | Helper notes & workspace chips |
| `Mono/KPI` | `JetBrains Mono` | `24px / 32px` | `700` (`tabular-nums`) | Dashboard KPI currency totals |
| `Mono/Total` | `JetBrains Mono` | `18px / 24px` | `700` (`tabular-nums`) | Invoice grand total readout |
| `Mono/Amount` | `JetBrains Mono` | `13px / 18px` | `500` (`tabular-nums`) | Line items, taxes, discounts, tolerances |
| `Mono/Code` | `JetBrains Mono` | `12px / 16px` | `400` | Invoice numbers, SHA-256 prefixes, audit hashes |

---

## 3. Spacing, Layout, Radii, Shadows & Focus

### Spacing & Layout (`4px` Grid)
- `space/1`: `4px` | `space/2`: `8px` | `space/3`: `12px` | `space/4`: `16px` | `space/5`: `20px` | `space/6`: `24px` | `space/8`: `32px` | `space/10`: `40px`
- `layout/sidebar-w`: `228px` | `layout/topbar-h`: `52px`

### Radii (`radius/*`)
- `radius/xs`: `4px` (AI compact tags, mini badges)
- `radius/sm`: `6px` (`--radius-sm` — inputs, buttons, small pills)
- `radius/md`: `8px` (`--radius-md` — cards, sub-panels, tabs)
- `radius/lg`: `12px` (`--radius-lg` — modals, outer dashboard containers)
- `radius/full`: `9999px` (pill badges)

### Shadows & Focus Indicators (`EffectStyles`)
- `Shadow/Subtle`: `0 1px 2px rgba(15, 23, 42, 0.05)`
- `Shadow/Card`: `0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.04)`
- `Shadow/Modal`: `0 16px 32px -6px rgba(15, 23, 42, 0.14), 0 4px 8px -2px rgba(15, 23, 42, 0.06)`
- `Focus/Ring-Cobalt`: `0 0 0 3px #BFDBFE` paired with `border-color: #1D4ED8` (`focus-visible`)

---

## 4. Direct Tailwind v4 / shadcn/ui CSS Custom Property Reference

Ready for Milestone M2 integration in `frontend/src/index.css`:

```css
:root {
  --radius: 0.5rem;
  --background: #faf9f6;
  --foreground: #0f172a;
  --card: #ffffff;
  --card-foreground: #0f172a;
  --popover: #ffffff;
  --popover-foreground: #0f172a;
  --primary: #1d4ed8;
  --primary-foreground: #ffffff;
  --secondary: #f1f5f9;
  --secondary-foreground: #0f172a;
  --muted: #f1f5f9;
  --muted-foreground: #475569;
  --accent: #eff6ff;
  --accent-foreground: #1e40af;
  --destructive: #b91c1c;
  --destructive-foreground: #ffffff;
  --border: #e2e8f0;
  --input: #cbd5e1;
  --ring: #bfdbfe;

  --bg-canvas: #faf9f6;
  --bg-surface: #ffffff;
  --bg-sidebar: #f3f4f6;
  --bg-muted: #f1f5f9;
  --bg-subtle: #f8fafc;
  --bg-advisory-warm: #fdf8f6;
  --border-default: #e2e8f0;
  --border-strong: #cbd5e1;
  --border-warm: #f5ebe6;
  --text-primary: #0f172a;
  --text-secondary: #475569;
  --text-muted: #64748b;

  --brand-primary: #1d4ed8;
  --brand-secondary: #0f172a;
  --brand-dark-accent: #60a5fa;
  --brand-hover: #1e40af;
  --brand-soft-bg: #eff6ff;
  --brand-soft-border: #bfdbfe;

  --status-success-fg: #047857;
  --status-success-bg: #ecfdf5;
  --status-success-border: #a7f3d0;
  --status-warning-fg: #b45309;
  --status-warning-bg: #fffbeb;
  --status-warning-border: #fde68a;
  --status-danger-fg: #b91c1c;
  --status-danger-bg: #fef2f2;
  --status-danger-border: #fecaca;
  --status-info-fg: #1e40af;
  --status-info-bg: #eff6ff;
  --status-info-border: #bfdbfe;

  --font-brand: 'Geist', sans-serif;
  --font-sans: 'Inter', ui-sans-serif, system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, monospace;
}
```
