# Frontend Component Map (Figma → React / shadcn/ui) — InvoiceFlow AI

**Version:** 1.0  
**Master Components Section:** [02 — Components (`4:2`)](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=4-2)  
**Target UI Primitives:** Tailwind CSS v4 + shadcn/ui (`new-york`, Radix UI) + Lucide Icons (`lucide-react`) + Recharts (`recharts`)

---

## 1. Brand & Chrome Components

| Figma Component & Node ID | Figma Variants | Target React Module(s) | Library / Primitive Mapping | Props, State & Accessibility Contract |
|---|---|---|---|---|
| **`BrandMark`** (`48:382`) & **`BrandWordmark`** (`48:422`) | `theme=Light\|Dark\|Mono-Black\|Mono-White`; `variant=Horizontal-Light\|Horizontal-Dark\|Compact-Nav\|Auth-Header` | `src/components/brand/BrandLogo.tsx` | Inline SVG `viewBox="0 0 48 48"` (Stream Fold 3 paths) + `Geist SemiBold` `-0.025em` wordmark + `AI` tag | Props: `variant: "horizontal" \| "compact" \| "auth" \| "mark"`, `theme?: "light" \| "dark" \| "mono"`. Preserves `0.5x` clear space; renders `<span>` (not `<h1>`) inside navbars so page `<h1>` stays semantically clean. |
| **`SidebarNav`** (`5:106`) + **`TopContextBar`** (`5:114`) + **`ModePill`** (`4:140`) | `mode=DemoSandbox \| OperatorLive` | `src/components/layout/AppShell.tsx`, `src/components/common/ModePill.tsx` | Custom Tailwind `228px` fixed rail (`#F3F4F6`) + Sheet drawer `< 1024px` + bottom tab bar `< 768px` + `lucide-react` (`LayoutDashboard`, `FileText`, `Clock`, `UserCog`, `LogOut`, `Upload`) + shadcn `Badge`, `Button`, `DropdownMenu` | Shows `Demo Sandbox · Synthetic` amber badge + `Reset Demo` + `Sign In / Register` when unauthenticated; shows `Private Workspace · <full_name>` blue badge + `Profile` + `Sign Out` when authenticated. Polls `/health` and surfaces non-blocking cold-start wake pill after `2.5 s`. |
| **`AuthCardShell`** (`29:2`) + **`PasswordField`** (`29:2`) | Default, Focus, Revealed, Strength Rules, Error | `src/components/auth/AuthCardShell.tsx`, `src/components/common/PasswordInput.tsx` | shadcn `Card`, `Input`, `Button`, `Alert`, `lucide-react` (`Eye`, `EyeOff`, `CheckCircle2`, `Circle`, `ShieldCheck`) | Centered Warm Alabaster `#FAF9F6` shell with `BrandLogo (variant="auth")`; `type="password" \| "text"` reveal toggle with `aria-label`; live password rules (`>= 8` chars, `1+` letter, `1+` digit). |

---

## 2. Core Controls, Inputs & Semantic Badges

| Figma Component & Node ID | Figma Variants | Target React Module(s) | Library / Primitive Mapping | Props, State & Accessibility Contract |
|---|---|---|---|---|
| **`Icon/*`** (`4:5`–`4:42`) | `Dashboard`, `FileText`, `Audit`, `Upload`, `Check`, `Alert`, `XCircle`, `Search`, `Download`, `ChevronDown`, `Shield` | Imported directly from `lucide-react` | `lucide-react` `1.5px`–`2px` stroke icons | All decorative icons carry `aria-hidden="true"`; icon-only buttons require explicit `aria-label`. |
| **`Button`** (`4:65`) | `Primary \| Secondary \| Success \| Danger \| Ghost` × `Default \| Disabled` | `src/components/ui/button.tsx` | shadcn `Button` (`cva` extended with `success` (`#047857`) & `danger` (`#B91C1C`) variants) | `disabled` uses solid accessible slate surface (`bg-slate-100 text-slate-600 border border-slate-300`, `7.05:1` AA contrast) instead of dimmed opacity; wrapped in `Tooltip` explaining why when approval is blocked. |
| **`InputField`** (`4:90`) | `Default`, `Focus`, `NullMissing`, `Error`, `Readonly` | `src/components/common/LedgerInput.tsx` | shadcn `Input` + `Label` | Explicit `<label htmlFor>`. Distinguishes **`null`** (`border-dashed border-amber-300 bg-amber-50/40`, `"Not detected (null)"` placeholder) cleanly from `"0.00"`. Preserves exact string values without float coercion. `focus-visible` renders `Focus/Ring-Cobalt` (`0 0 0 3px #BFDBFE`). |
| **`SelectDropdown`** (`4:112`) | `Closed`, `Open` | `src/components/ui/select.tsx` | shadcn `Select` (Radix Select) | Full keyboard arrow navigation, ARIA listbox role, filter selection for Status, Validation, Duplicate, Currency, Export Mode. |
| **`StatusBadge`** (`4:121`), **`ValidationBadge`** (`4:128`), **`DuplicateBadge`** (`4:135`) | `PendingReview \| Approved \| Rejected \| Failed`; `Passed \| Warning \| Error`; `None \| NearDuplicate \| ExactDuplicate` | `src/components/invoices/InvoiceBadges.tsx` | shadcn `Badge` + `lucide-react` (`Clock`, `CheckCircle2`, `Ban`, `AlertCircle`, `AlertTriangle`, `Copy`) | **Never color-only:** every badge pairs a distinct semantic color fill/border/ink with an icon and explicit uppercase/title label. |

---

## 3. Data Visualization, Review Workbench & State Feedback

| Figma Component & Node ID | Figma Variants | Target React Module(s) | Library / Primitive Mapping | Props, State & Accessibility Contract |
|---|---|---|---|---|
| **`KpiCard`** (`5:40`) | Default, Loading Skeleton | `src/components/dashboard/KpiCard.tsx` | shadcn `Card` (`1px border-[#E2E8F0]`) + `JetBrains Mono tabular-nums` | Displays single-currency metrics (`active_currency`), secondary subtitle, optional drilldown link to `/invoices?...`. |
| **`DashboardCharts`** (`S-01` right/left chart frames) | Bar, Breakdown, Vendor Progress | `src/components/dashboard/SpendCharts.tsx` | `recharts` (`ResponsiveContainer`, `BarChart`, `Bar`, `XAxis`, `YAxis`, `Tooltip`, `PieChart`/`Bar` breakdown) | Strictly receives single-currency amounts converted only for bar heights; formatted display labels keep exact backend decimal strings (`formatCurrencyString`). |
| **`ReviewStepHeader`** (`5:39`) | `Step1_Inspect`, `Step2_Verify`, `Step3_Decide` | `src/components/review/ReviewStepHeader.tsx` | Custom Warm Advisory bar (`bg-[#FDF8F6] border-[#F5EBE6] rounded-lg`) | Derives active step live from workbench state (`hasBlockingErrors`, `isDirty`, `status`). |
| **`ValidationAlert`** (`5:13`) & **`DuplicateAlertCard`** (`5:14`) | `Passed`, `Warning`, `Error` | `src/components/review/ValidationPanel.tsx`, `src/components/review/DuplicatePanel.tsx` | shadcn `Alert` + `Badge` + `Button` | Renders plain-English message + `code` (`TOTAL_MISMATCH`, `LINE_MATH_MISMATCH`, etc.) + monospace comparison (`Expected` / `Actual` / `Difference`) + direct link to matched invoice UUID. |
| **`LineItemRow`** (`5:88`) | Valid, Math Mismatch, Readonly | `src/components/review/LineItemsEditor.tsx` | Editable inputs (`description`, `quantity` 4dp, `unit_price` 4dp, `tax_amount` 2dp, `line_total` 2dp) + row `Match` / `Error` pill + Delete (`Trash2`) | Includes UI helper `+ Add Row` & `Auto-Sum Lines`; authoritative tolerance verification (`±$0.02` line, `±$0.05` aggregate) runs strictly on backend `PATCH`/`POST validate` / `POST /demo/validate-sandbox`. |
| **`DocumentStage`** (`S-04` left pane, `S-04c`) | `DemoAssetStream`, `InSessionObjectUrl`, `NoPersistedFileCard` | `src/components/review/DocumentViewer.tsx` | `<object>` / `<iframe type="application/pdf">` + Zoom controls (`Fit Width`, `100%`, `+`) OR privacy card with local `<input type="file">` `ObjectURL` preview attach | Never appends JWTs to query strings; if `demo_asset_key` `/demo/assets/*` returns `404` (`GAP-08`) or `persisted_original_file=false` (`GAP-05`), renders synthetic/metadata fallback + optional client-only file preview button. |
| **`TableHeader`** (`5:63`), **`TableRow`** (`5:84`), **`PaginationBar`** (`5:85`), **`InvoiceCard`** (`5:53`) | `Default \| Warning`; `DemoSample \| MobileRow` | `src/components/invoices/InvoiceTable.tsx`, `src/components/invoices/InvoiceMobileCard.tsx` | shadcn `Table` (`>= 768px`) / stacked `Card` (`< 768px`) + `PaginationBar` | Right-aligned `tabular-nums` money columns, sortable headers (`created_at`, `invoice_date`, `total_amount`, `vendor_name`), keyboard-accessible rows. |
| **`DialogContainer`** (`5:117`) | Modals (`S-03`, `M-01..M-04`) | `src/components/ui/dialog.tsx` | shadcn `Dialog` (Radix Dialog) | Automatic focus trap, `Esc` dismiss (unless in-flight upload), full-height mobile sheet adaptation on `< 640px`. |
| **`SkeletonBlock`** (`5:94`), **`EmptyErrorState`** (`5:105`), **`ToastNotification`** (`5:60`) | `EmptyQueue \| ErrorRetry`; `Success \| Warning \| Error` | `src/components/common/StateViews.tsx`, `src/components/ui/toaster.tsx` | shadcn `Skeleton`, `Alert`, `BrandLogo (variant="mark")`, `role="status"`/`aria-live="polite"` toast queue | Explicit loading, cold-start (`>2.5s`), empty, HTTP retry, and actionable confirmation feedback across all async views. |
