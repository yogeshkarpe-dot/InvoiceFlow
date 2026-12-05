# Figma Implementation Plan — InvoiceFlow AI

**Phase:** 4 — Figma Blueprint & Frontend Design-System Handoff  
**Prerequisite:** Explicit user approval of Direction 1 (*Precision Ledger*), Direction 2 (*Auditor's Cockpit*), or Direction 3 (*Warm Advisory*) from [DESIGN-DIRECTIONS.md](DESIGN-DIRECTIONS.md).  
**Related Docs:** [SCREEN-INVENTORY.md](SCREEN-INVENTORY.md) | [USER-FLOWS.md](USER-FLOWS.md) | [UX-RESEARCH.md](UX-RESEARCH.md)

---

## 1. Figma File Architecture (7-Page Structure)

| Page | Purpose | Key Contents |
| :--- | :--- | :--- |
| **`00 · Cover & Approved Direction`** | Project summary & sign-off | Selected aesthetic, font pairings, status legend, backend scope notes |
| **`01 · Foundations & Variables`** | Design tokens & typography | Color variables, type scale (`tabular-nums` styles), spacing (`4px` grid), radii, elevation |
| **`02 · Component Library`** | Reusable Auto-Layout components | shadcn/ui base primitives + domain modules with full interactive/state variants |
| **`03 · Desktop Screens (1440×900)`** | Primary production artboards | `S-01` Dashboard, `S-02` History, `S-04` Review Workbench (Clean, Math Error, Duplicate, Locked), `S-05` Audit Log |
| **`04 · Modals & Edge States`** | All overlays & 4-state UI coverage | `S-03` Upload/Sample Modal, `M-01`..`M-04`, Loading/Cold-Start, Empty, `409`/`415`/`422`/`429` Errors, `persisted_original_file=false` view |
| **`05 · Responsive (768px & 390px)`** | Tablet & mobile adaptations | Stacked split-pane Review Workbench, drawer navigation, horizontal-scroll safe tables |
| **`06 · Interactive Prototype`** | End-to-end clickable walkthrough | Wired flows for Public Demo Sandbox + Operator Upload/Review/Approve/Reject |

---

## 2. Figma Variables & Tailwind CSS v4 Mapping

Every Figma Variable maps 1:1 to CSS custom properties in [frontend/src/index.css](file:///d:/FreelancePortfolio/InvoiceFlow/frontend/src/index.css) (`@theme inline`) so developer handoff requires zero guesswork:

### Collection A: `Semantic Colors`
| Figma Variable | Maps to CSS Var | Role |
| :--- | :--- | :--- |
| `bg/canvas` | `--background` | Main viewport canvas |
| `bg/surface` | `--card` | Cards, panels, table containers |
| `bg/nav` | `--sidebar` / `--card` | Left sidebar / dark rail / top nav depending on chosen direction |
| `bg/muted` | `--muted` | Table headers, skeleton blocks, subtle wells |
| `text/primary` | `--foreground` | Primary headings, figures, labels |
| `text/secondary` | `--muted-foreground` | Helper text, subtitles, field metadata |
| `border/default` | `--border` | `1px` hairlines, form inputs, dividers |
| `brand/primary` | `--primary` | Primary buttons, active navigation indicators |
| `status/success-fg`, `status/success-bg` | `--success-*` | `Approved`, `Passed`, matching totals |
| `status/warning-fg`, `status/warning-bg` | `--warning-*` | `Warning` (non-blocking), `Potential Duplicate` |
| `status/error-fg`, `status/error-bg` | `--destructive-*` | `Failed` validation (blocking), `Rejected`, `409`/`422` errors |
| `status/info-fg`, `status/info-bg` | `--info-*` | `Pending Review` (`needs_review`), `Demo Mode` pill |

### Collection B: `Typography Styles`
- `Display / KPI` (`28px/32px`, `600`, `tabular-nums`)
- `Heading / H1` (`20px/28px`, `600`, `-0.02em`)
- `Heading / H2` (`16px/24px`, `600`)
- `Body / Regular` (`14px/20px`, `400`)
- `Body / Dense Table` (`13px/18px`, `400`)
- `Label / Uppercase Meta` (`11px/16px`, `600`, `+0.04em`)
- `Mono / Financial` (`13px/18px`, `500`, `tabular-nums`)
- `Mono / Code & Hash` (`12px/16px`, `400`)

### Collection C: `Spacing & Radii`
- `space/1` (`4px`) through `space/12` (`48px`) on strict `4px` grid.
- `radius/sm`, `radius/md`, `radius/lg`, `radius/xl` set dynamically from the chosen direction (`Precision Ledger`, `Auditor's Cockpit`, or `Warm Advisory`).

---

## 3. Core Component Inventory (`02 · Component Library`)

All components built with **Auto Layout**, **hug/fill constraints**, and explicit **Figma Component Properties**:

1. **`AppShell`** (`mode=demo | operator`, `coldStart=false | true`)
2. **`ModeBanner`** (`demo_sandbox` with `Reset Demo` + `Operator Sign In` vs `operator_active`)
3. **`StatusBadge`** (`variant=pending_review | approved | rejected | failed`) — renders `"Pending Review"`, `"Approved"`, `"Rejected"`, `"Failed"`
4. **`ValidationBadge`** (`variant=passed | warning | failed`)
5. **`DuplicateBadge`** (`variant=none | potential_duplicate`)
6. **`KpiCard`** (`state=default | loading | empty`)
7. **`ValidationIssueCard`** (`severity=error | warning`, shows `code`, `field`, `message`, `Expected / Actual / Δ`)
8. **`DuplicateAlertCard`** (`signal=exact_file | business_id | near_duplicate`, with `Compare` link)
9. **`EditableField`** (`state=populated | null_unextracted | dirty | error | locked`) — distinctly styles `null` (`"Not extracted"`) vs `"0.00"`
10. **`LineItemRow`** (`state=valid | math_mismatch | missing_total | locked`)
11. **`DocumentStage`** (`source=pdf_preview | in_session_blob | metadata_only_privacy_card`) — handles `GAP-05` gracefully!
12. **`StateBlock`** (`state=loading | empty | success | error`)

---

## 4. Frame Checklist (`03` & `04`)

### Desktop Frames (`1440×900`)
1. `01_Dashboard_Demo_Active` (with `USD` currency active, Recharts charts, Attention Queue)
2. `02_Dashboard_ColdStart_Loading` (with >2.5s wake banner + skeleton KPIs)
3. `03_Dashboard_Empty_Operator` (fresh operator workspace onboarding state)
4. `04_Invoices_History_Populated` (search, status/validation/duplicate filters, CSV menu)
5. `05_Invoices_History_Empty_Filter` (0 matches + `Reset Filters`)
6. `06_Review_Clean_Pending` (`needs_review`, `passed`, PDF preview visible)
7. `07_Review_Blocking_Math_Error` (`Apex` sample: `TOTAL_MISMATCH`, Approve disabled with tooltip)
8. `08_Review_Null_Fields_EUR` (`Cascade EUR`: `due_date=null`, `discount=null`, distinct from `0.00`)
9. `09_Review_Duplicate_Detected` (`near_duplicate` banner + Override/Reject paths)
10. `10_Review_Historical_No_File_Persisted` (`persisted_original_file=false` metadata/SHA-256 card + Attach Local Reference button)
11. `11_Review_Approved_Locked` (immutable terminal view, `Approved` badge, Audit Trail tab visible)
12. `12_Review_Rejected_Locked` (immutable terminal view with rejection reason)
13. `13_Global_Audit_Log` (workspace-wide chronological events + expandable diff JSON)

### Modals & Overlay Frames
14. `M01_Upload_Operator_Dropzone` (ready + 3-step extraction progress + `409`/`413`/`415`/`422`/`429` error states)
15. `M02_Upload_Demo_Sample_Picker` (4 synthetic PDFs + gated live upload CTA)
16. `M03_Operator_SignIn_Modal` (passcode input + `401`/`429` feedback)
17. `M04_Duplicate_Override_Modal` (checkbox + `>= 5` char justification)
18. `M05_Reject_Invoice_Modal` (`>= 5` char reason + terminal warning)
19. `M06_CSV_Export_Popover` (`Summary` vs `Line Items`, CWE-1236 safe notice)

---

## 5. Interactive Prototype Flow (`06 · Interactive Prototype`)

1. Start at `01_Dashboard_Demo_Active` → click **Needs Attention** `Apex Freight` row → lands on `07_Review_Blocking_Math_Error`.
2. Show disabled **Approve** tooltip → click **Save & Revalidate** → transitions to `06_Review_Clean_Pending`.
3. Click **Approve** → transitions to `11_Review_Approved_Locked` → switch tab to **Audit Trail**.
4. Click **+ Upload / Try Sample** → `M02_Upload_Demo_Sample_Picker` → **Operator Sign In** (`M03`) → `M01_Upload_Operator_Dropzone`.
5. Navigate to `04_Invoices_History_Populated` → open `M06_CSV_Export_Popover`.

---

## 6. Pre-Implementation Backend Gap Checklist (Required Before Live React Wiring)

Before wiring live frontend screens to FastAPI after Figma sign-off, resolve the backend gaps cataloged in [UX-RESEARCH.md](UX-RESEARCH.md) §4:
1. Implement `GET /api/v1/dashboard/summary` (`GAP-01`)
2. Implement `GET /api/v1/invoices` search/filter/pagination (`GAP-02`)
3. Implement `GET /api/v1/invoices/export.csv` (`GAP-03`)
4. Implement `GET /api/v1/audit-events` (`GAP-04`)
5. Align `seed.py` `demo_asset_key` values with `DEMO_FIXTURES` (`GAP-08`) and optionally wire `detect_duplicates` inside `POST /demo/extract-sample` (`GAP-07`)
6. Implement `DELETE /api/v1/invoices/{id}` if draft deletion is included in the UI (`GAP-06`)
