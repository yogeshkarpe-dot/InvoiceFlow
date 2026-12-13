export type WorkspaceMode = "demo" | "user";

export type InvoiceStatus =
  | "uploaded"
  | "extracting"
  | "needs_review"
  | "approved"
  | "rejected"
  | "failed";

export type ValidationStatus = "pending" | "passed" | "warning" | "failed";

export type DuplicateStatus = "none" | "potential_duplicate";

export type InvoiceSortBy =
  | "created_at"
  | "invoice_date"
  | "total_amount"
  | "vendor_name"
  | "invoice_number";
export type SortDirection = "asc" | "desc";
export type CsvExportMode = "summary" | "line_items";

export interface HealthResponse {
  status: "ok";
  database: "ok" | "unavailable";
  demo_seeded: boolean;
  gemini_configured: boolean;
  live_extraction_enabled?: boolean;
  password_recovery_available?: boolean;
  timestamp: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details: unknown;
}

export interface ApiErrorEnvelope {
  error: ApiErrorBody;
}

export interface UserProfileResponse {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  created_at: string;
  password_updated_at: string;
  last_login_at: string | null;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: "bearer";
  mode: "user";
  expires_at: string;
  user: UserProfileResponse;
}

export interface SessionStatusResponse {
  authenticated: boolean;
  mode: WorkspaceMode;
  expires_at: string | null;
  user: UserProfileResponse | null;
}

export interface RegisterRequest {
  full_name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ProfileUpdateRequest {
  full_name: string;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  new_password: string;
}

export interface LogoutRequest {
  revoke_all?: boolean;
}

export interface ActionMessageResponse {
  ok: boolean;
  message: string;
}

export interface ValidationIssueResponse {
  code: string;
  severity: "error" | "warning" | string;
  field: string;
  message: string;
  expected: string | null;
  actual: string | null;
  difference: string | null;
}

export interface DuplicateMatchResponse {
  matched_invoice_id: string;
  matched_invoice_number: string | null;
  matched_vendor_name: string | null;
  signal_type: string;
  severity: string;
  reason: string;
}

export interface VendorSummaryResponse {
  id: string;
  name: string;
  tax_id: string | null;
  email: string | null;
  address: string | null;
}

export interface InvoiceLineItemInput {
  line_order: number;
  description: string;
  quantity: string | null;
  unit_price: string | null;
  tax_amount: string | null;
  line_total: string | null;
}

export interface InvoiceLineItemResponse {
  id: string;
  line_order: number;
  description: string;
  quantity: string | null;
  unit_price: string | null;
  tax_amount: string | null;
  line_total: string | null;
}

export type AuditActorType = "user" | "operator" | "system" | "demo_seed" | "demo_visitor";

export interface AuditEventResponse {
  id: string;
  invoice_id: string | null;
  invoice_number?: string | null;
  vendor_name?: string | null;
  event_type: string;
  actor_type: string;
  actor_label: string;
  summary: string;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

export interface AuditEventListResponse {
  items: AuditEventResponse[];
}

export interface PaginationMeta {
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
}

export interface GlobalAuditEventListResponse {
  items: AuditEventResponse[];
  pagination: PaginationMeta;
}

export interface InvoiceUpdateRequest {
  vendor_name?: string | null;
  vendor_tax_id?: string | null;
  vendor_email?: string | null;
  vendor_address?: string | null;
  invoice_number?: string | null;
  invoice_date?: string | null;
  due_date?: string | null;
  currency?: string | null;
  po_number?: string | null;
  payment_terms?: string | null;
  subtotal_amount?: string | null;
  tax_amount?: string | null;
  discount_amount?: string | null;
  total_amount?: string | null;
  review_notes?: string | null;
  line_items?: InvoiceLineItemInput[] | null;
  expected_updated_at?: string | null;
}

export interface InvoiceApproveRequest {
  notes?: string | null;
  confirm_duplicate_override?: boolean;
  duplicate_override_reason?: string | null;
  expected_updated_at?: string | null;
}

export interface InvoiceRejectRequest {
  rejection_reason: string;
  expected_updated_at?: string | null;
}

export interface InvoiceDetailResponse {
  id: string;
  is_demo: boolean;
  status: InvoiceStatus;
  status_label: string;
  source_type: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  file_sha256: string;
  demo_asset_key: string | null;
  vendor: VendorSummaryResponse | null;
  vendor_name_extracted: string | null;
  vendor_tax_id_extracted: string | null;
  vendor_email_extracted: string | null;
  vendor_address_extracted: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  due_date: string | null;
  currency: string | null;
  po_number: string | null;
  payment_terms: string | null;
  subtotal_amount: string | null;
  tax_amount: string | null;
  discount_amount: string | null;
  total_amount: string | null;
  ai_confidence: string | null;
  ai_model: string | null;
  ai_prompt_version: string | null;
  raw_extraction_json: Record<string, unknown> | null;
  extraction_error: string | null;
  validation_status: ValidationStatus;
  validation_issues: ValidationIssueResponse[];
  duplicate_status: DuplicateStatus;
  duplicate_of_invoice_id: string | null;
  duplicate_details: DuplicateMatchResponse[];
  review_notes: string | null;
  rejection_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  line_items: InvoiceLineItemResponse[];
  audit_events: AuditEventResponse[];
  created_at: string;
  updated_at: string;
}

export interface InvoiceSummaryItem {
  id: string;
  status: InvoiceStatus;
  status_label: string;
  source_type: string;
  vendor_name: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  due_date: string | null;
  currency: string | null;
  total_amount: string | null;
  ai_confidence: string | null;
  validation_status: ValidationStatus;
  duplicate_status: DuplicateStatus;
  created_at: string;
}

export interface InvoiceListResponse {
  items: InvoiceSummaryItem[];
  pagination: PaginationMeta;
}

export interface InvoiceListQuery {
  flagged?: boolean;
  q?: string;
  status?: InvoiceStatus;
  validation_status?: ValidationStatus;
  duplicate_status?: DuplicateStatus;
  currency?: string;
  date_from?: string;
  date_to?: string;
  min_amount?: string;
  max_amount?: string;
  sort_by?: InvoiceSortBy;
  sort_dir?: SortDirection;
  page?: number;
  page_size?: number;
}

export interface AuditListQuery {
  event_type?: string;
  actor_type?: "user" | "operator" | "system" | "demo_seed" | string;
  invoice_id?: string;
  q?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
}

export type SandboxValidateRequest = InvoiceUpdateRequest;

export interface SandboxComputedResponse {
  line_items_sum: string | null;
  expected_total: string | null;
}

export interface SandboxValidateResponse {
  validation_status: ValidationStatus;
  validation_issues: ValidationIssueResponse[];
  computed: SandboxComputedResponse;
}

export interface DashboardKpisResponse {
  total_invoices: number;
  needs_review_count: number;
  needs_review_amount: string;
  approved_count: number;
  approved_spend_amount: string;
  rejected_count: number;
  failed_count: number;
  flagged_issues_count: number;
  avg_ai_confidence: string | null;
}

export interface MonthlySpendItem {
  month: string;
  approved_amount: string;
  invoice_count: number;
}

export interface StatusBreakdownItem {
  status: string;
  count: number;
}

export interface TopVendorItem {
  vendor_name: string;
  approved_amount: string;
  invoice_count: number;
}

export interface AttentionInvoiceItem {
  id: string;
  invoice_number: string | null;
  vendor_name: string | null;
  total_amount: string | null;
  currency: string | null;
  status: InvoiceStatus;
  validation_status: ValidationStatus;
  duplicate_status: DuplicateStatus;
  invoice_date: string | null;
}

export interface DashboardSummaryQuery {
  currency?: string;
  date_from?: string;
  date_to?: string;
}

export interface DashboardSummaryResponse {
  mode: WorkspaceMode;
  active_currency: string;
  available_currencies: string[];
  date_from?: string | null;
  date_to?: string | null;
  kpis: DashboardKpisResponse;
  monthly_spend: MonthlySpendItem[];
  status_breakdown: StatusBreakdownItem[];
  top_vendors: TopVendorItem[];
  attention_invoices: AttentionInvoiceItem[];
}

export interface ExtractedLineItem {
  line_order: number;
  description: string | null;
  quantity: string | null;
  unit_price: string | null;
  tax_amount: string | null;
  line_total: string | null;
}

export interface ExtractedInvoiceData {
  vendor_name: string | null;
  vendor_tax_id: string | null;
  vendor_email: string | null;
  vendor_address: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  due_date: string | null;
  currency: string | null;
  po_number: string | null;
  payment_terms: string | null;
  subtotal_amount: string | null;
  tax_amount: string | null;
  discount_amount: string | null;
  total_amount: string | null;
  ai_confidence: string | null;
  line_items: ExtractedLineItem[];
}

export interface ExtractionMetadataResponse {
  provider: string;
  model: string;
  prompt_version: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  file_sha256: string;
  page_count: number | null;
  persisted_original_file: false;
}

export interface ExtractionResponse {
  invoice_id: string;
  is_demo: boolean;
  status: InvoiceStatus;
  source_type: string;
  demo_asset_key: string | null;
  validation_status: ValidationStatus;
  validation_issues: ValidationIssueResponse[];
  duplicate_status: DuplicateStatus;
  duplicate_details: DuplicateMatchResponse[];
  metadata: ExtractionMetadataResponse;
  extracted_data: ExtractedInvoiceData;
}

export interface DemoSampleSummary {
  sample_key: string;
  title: string;
  filename: string;
  mime_type: string;
  description: string;
  scenario_tag: string;
  asset_url: string;
}

export interface DemoSampleListResponse {
  items: DemoSampleSummary[];
}

export interface ExtractDemoSampleRequest {
  sample_key: string;
}

export interface BinaryDownloadResult {
  blob: Blob;
  filename: string | null;
  contentType: string;
}
