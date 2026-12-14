# Production performance and reliability review

## Release closure provenance — 2026-12-14

The timings below belong to the measured bfe43db deployment and sample/environment described here; they are not fresh ae46dd0 benchmarks. Current ae46dd0 acceptance preserves the controlled local 43-second recovery evidence and completed bounded production checks. Documentation-only Step 10.7A reused these results and made only three read-only availability requests. No new p95, Lighthouse score, real-user performance or production cold-start measurement is claimed. See [current acceptance](PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md).


2026-12-12 ? Approved release bfe43db4c94c4984b3a6cd29d1f300caef173ed5. Warm production API latency was suitable for the small synthetic portfolio sample. Cold startup and sparse recovery coverage remain free-tier limitations. **GO for separately authorized Step 10.7 within that scope.**

## Method

Headless installed Chrome 159.0.8154.58 on Windows from this workstation, 1440 x 900 desktop and 390 x 844 mobile viewport. No device/CPU/network throttling, no real-user telemetry. Five sequential requests for each of four public API paths, 20 timed requests total, plus normal browser navigation and one public CSV download. No private login or new sessions. No production bulk data or load test. Timings include client/network/edge/proxy/backend/DB time. p95 uses nearest rank; with n=5 it is the maximum and has poor statistical precision.

| Endpoint | n | Median ms | Sample p95 ms | Errors |
|---|---|---|---|---|
| Demo dashboard | 5 | 152 | 304 | 0 |
| Demo invoice list | 5 | 115 | 122 | 0 |
| Demo detail | 5 | 136 | 317 | 0 |
| Approved, sorted, page_size=2 | 5 | 112 | 131 | 0 |

Observed warm sample error rate 0/20. Browser public CSV generated 1915 bytes in 772 ms, n=1. This measures client export of eight synthetic invoices. It is not a private streamed CSV latency measurement. Existing private authenticated CSV correctness passed Step 10.5B.

Initial document n=1 had TTFB 6165.6 ms, DOMContentLoaded 6394.2 ms and load 6394.3 ms. Encoded HTML 660 bytes and transfer 960 bytes. First-navigation JavaScript/CSS transfer sum 298560 bytes, including the dashboard chart chunk. Largest encoded resources were SpendCharts 122667 bytes, React vendor 86723, entry 47560 and CSS 11138. These are browser transfer measurements, not uncompressed bundle size. Review, invoice list, audit, sample dialog, PDF and worker chunks loaded separately on route use. Raw resource timings and paths are in performance.json.

An earlier probe timed out after 65 seconds waiting for charts, with no retained diagnostic body, so its cause cannot be attributed conclusively to Render cold start. A subsequent complete run succeeded with zero unexpected browser/page/network errors. Keep this initial failure in the evidence assessment; 0/20 describes only the completed warm API sample. No uptime/SLA claim follows.

## Frontend lab review

Lighthouse was not installed. Equivalent targeted Chrome navigation/resource and responsive checks were used; no Lighthouse score, LCP, CLS, TBT or WCAG certification is claimed. Mobile document width and scrollWidth both 390, and zero blank unlabelled buttons were found by the simple DOM probe. Screenshot mobile-dashboard.png is sanitized. Reused seven-viewport UAT, keyboard focus/modal return, labelled inputs, 17.85:1 sampled heading contrast and route/PDF CSP browser checks. These cover sampled behavior; visual stability and screen-reader coverage remain partial. A formal Lighthouse/axe pass is a useful later diagnostic, not a release-blocking score invented for this review.

## Local database and reliability

Used existing isolated invoiceflow_step8_e2e on loopback port 55433, no production data generation. Instrumented SQLAlchemy before_cursor_execute. A two-row public invoice page used three statements including count and eager vendor loading. Eight-invoice CSV loading/rendering used five statements and produced 1940 bytes. EXPLAIN FORMAT JSON on owner/date paging used ix_invoices_workspace_date. Small-fixture plans do not establish large-data performance; no bulk/concurrency throughput benchmark was attempted. Existing concurrency tests cover correctness and passed again.

The local pooled engine recovered SELECT 1 after explicit connection invalidation and rollback. Production source pool_pre_ping=true, size=2, max_overflow=1, timeout=10s, recycle=300s, connect_timeout=10s and prepare_threshold=None. This is a maximum of three application connections per process, not the server max_connections value. Mid-transaction DB failures are not transparently replayed. Existing transaction rollback tests passed.

Reused actual 42.922-second idle wake and Step 10.5B controlled delayed GET recovery at 43.512 seconds. Dashboard timeout is 60 seconds, proxy 65 seconds. Other requests may require manual retry. Abort signals propagate cancellation. Writes retain in-flight guards and ambiguous-result reconciliation; no uncontrolled write retry was introduced. Provider retry is bounded, quota failures sanitized and production live extraction disabled. No production outage was induced.

Production read-only pg_database_size was 8855552 bytes, an internal PostgreSQL size measure. It is not Neon billed storage or monthly compute usage. Server max_connections was 901; this does not prove the account pooler allowance. Dashboard compute/network/request counters remain unavailable. Source pool and small SQL sample do not prove actual Render resident memory or peak CPU.

## Commands and evidence

Used `node .integration/step106-perf.cjs`, `backend/.venv/Scripts/python.exe .integration/step106-db.py`, history scanning and focused pytest via integration.configure with an explicit local TEST_DATABASE_URL. The first local pytest invocation used incorrect paths after configure changed cwd; it collected no tests. Corrected invocation passed 12 tests. No meaningful assertions were suppressed. Exact probe implementations remain ignored to avoid credential artifacts. Sanitized performance.json, summary.json, database.json and security.json are under docs/qa/step10.6.

Priorities are to observe repeated initial-load failures before choosing a fix, measure with more lab samples if the issue persists, and keep expensive PDF/chart work lazy. No speculative optimization or code change is justified by this small sample.
