# 85-second product demonstration

Audience: prospective clients and portfolio reviewers. Record the actual app; no generated footage. Spoken script is 167 words by a simple word count; rehearse to 85 seconds, allowing pauses for the amounts and confirmation. Keep a small persistent caption: **Fictional samples · Hosted live AI off**.

| Time | Exact recording actions | Narration | Caption / transition |
|---|---|---|---|
| 0–8s | Open the public dashboard in a fresh, signed-out tab; frame title and attention KPI. | “An invoice can look routine and still contain a mistake. I built InvoiceFlow to bring review, checks and decisions into one workspace.” | Invoice review, with financial controls. Start directly on product. |
| 8–18s | Select Needs attention; show the two records and possible-duplicate badge. | “The overview points to invoices needing attention, including possible duplicates, so the next review task is easy to find.” | Find the exceptions. Straight cut. |
| 18–30s | Return dashboard → Invoice options → Clean USD Invoice → wait for Sample ready for review → Review Invoice. | “This hosted demonstration uses fictional invoices and prepared sample results. It does not call live AI. The separately configured local workflow supports AI extraction.” | Sample results, not live AI. Let the real loading state finish. |
| 30–45s | On that visitor-local sample, change Grand Total from 1540.00 to 999.00 → Save Changes. Show discrepancy and disabled Approve Invoice. | “The captured information remains editable. Here, the calculated total is 1,540 dollars, but the entered total is 999. The discrepancy blocks approval.” | Calculated $1,540 · Entered $999 · Difference $541. Gentle cursor movement. |
| 45–58s | Restore 1540.00 → Save Changes → wait for Approve Invoice enabled → click it; pause on confirmation. | “After correcting the amount, I review the source and make an explicit decision. Passing checks never substitutes for that judgment. Approval does not send a payment.” | Human decision required. No fake progress. |
| 58–69s | Confirm Approval on the browser-local sample → open its activity tab. | “The review history explains what changed and which decision followed. Demo decisions affect only this tab, leaving shared records unchanged.” | A visible decision trail. Cut after confirmation settles. |
| 69–77s | Brief separately recorded insert: fresh EUR sample → Review → Reject → type “Sample invoice requires supplier clarification” → confirm locally. | “If an invoice should not proceed, rejection records a reason instead.” | Approve or reject deliberately. Label insert: another sample. |
| 77–85s | Show invoice list and CSV menu, then return to dashboard or end card. | “Explore the samples or review the code. If your team has a similar workflow, let's discuss the review and controls you need.” | Live demo: invoiceflow-b6x.pages.dev · Built by Yogesh Karpe. |

## Recording procedure and safety

Use an already installed OBS Studio or Windows screen recorder; no purchase is required for this package. In OBS, create a scene, add Window Capture for the browser, choose a microphone, set1920×1080 at 30 fps if supported, make a short audio test, then Start Recording/Stop Recording. Windows recording may also be used if already available; verify that menus and dialogs are included. This is a recording plan, not an installed-tool verification or a completed video.

Close notifications, password managers, developer tools and unrelated tabs. Capture public demo only; never sign into the verification account or show tokens/settings. Keep browser zoom readable. Use real footage at normal speed for decisions and checks. A cut across a backend wake-up is acceptable if labeled “after service wake-up”; do not present it as extraction speed. Warm the app manually once for rehearsal, without a scheduled keep-alive.

Rehearse the edits and decisions only on samples created in the current public browser tab. Do not call private mutation endpoints, change seeded records or submit a real file. If the tab is authenticated, stop and open a new signed-out browser profile. Use Reset Demo only for this visitor's local state between takes. Different sample picker results can differ from existing seeded invoice values; do not splice them as though they are one invoice.

Export a local MP4 after reviewing the recording for private information, unreadable text and unintended desktop content. Add captions and the supplied script manually. No video has been generated, recorded, uploaded or published by this task. See [asset index](README.md) for stills; do not animate stills and imply live application footage.
