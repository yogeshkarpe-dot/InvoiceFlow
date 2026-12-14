import * as React from "react";

import { useToast } from "@/components/ui/toast-context";
import { useAuth } from "@/contexts/auth-context";
import { useDemoSandbox } from "@/contexts/demo-sandbox-context";
import { invalidateWorkspaceInvoiceCaches } from "@/hooks/useInvoicesList";
import { ApiClientError } from "@/lib/api";
import {
  applyDemoSandboxToInvoiceDetail,
  getDemoSandboxExtractedDetail,
  recordDemoSandboxCorrection,
  recordDemoSandboxDecision,
} from "@/lib/demoSandboxInvoices";
import {
  buildDraftFromDetail,
  buildUpdatePayloadFromDraft,
  serializeDraftForDirtyCheck,
  validateReviewDraft,
  type InvoiceReviewFormDraft,
  type LineItemFieldErrors,
  type ReviewFormValidationResult,
} from "@/lib/invoiceReviewForm";
import { workspaceCache } from "@/lib/workspaceCache";
import { validateDemoSandbox } from "@/services/demoApi";
import {
  approveInvoice,
  getInvoiceDetail,
  rejectInvoice,
  revalidateInvoice,
  updateInvoice,
} from "@/services/invoicesApi";
import type {
  InvoiceApproveRequest,
  InvoiceDetailResponse,
  WorkspaceMode,
} from "@/types/api";

export interface ConcurrencyConflictState {
  message: string;
  currentUpdatedAt: string | null;
}

export interface UseInvoiceReviewResult {
  mode: WorkspaceMode;
  userId: string | null;
  invoice: InvoiceDetailResponse | null;
  draft: InvoiceReviewFormDraft | null;
  isLoading: boolean;
  isSlowWake: boolean;
  isSaving: boolean;
  isRevalidating: boolean;
  isSubmittingDecision: boolean;
  loadError: ApiClientError | Error | null;
  saveError: string | null;
  decisionError: string | null;
  concurrencyConflict: ConcurrencyConflictState | null;
  staleServerUpdated: boolean;
  validationErrors: ReviewFormValidationResult;
  isEditable: boolean;
  isFinalized: boolean;
  isDirty: boolean;
  setDraft: React.Dispatch<React.SetStateAction<InvoiceReviewFormDraft | null>>;
  saveCorrections: () => Promise<boolean>;
  revalidateNow: () => Promise<void>;
  approveInvoiceNow: (payload?: Omit<InvoiceApproveRequest, "expected_updated_at">) => Promise<boolean>;
  rejectInvoiceNow: (rejectionReason: string) => Promise<boolean>;
  discardChanges: () => void;
  reloadFromServer: () => void;
  syncBaselineKeepEdits: () => Promise<void>;
  clearSaveError: () => void;
  clearDecisionError: () => void;
}

const EMPTY_VALIDATION: ReviewFormValidationResult = {
  valid: true,
  fieldErrors: {},
  lineErrors: {},
};

function buildDetailCacheKey(
  mode: WorkspaceMode,
  userId: string | null,
  resetVersion: number,
  invoiceId: string,
): string {
  return mode === "user" && userId
    ? `user:${userId}:invoice-detail:${invoiceId}`
    : `demo:invoice-detail:v${resetVersion}:${invoiceId}`;
}

interface ReviewReducerState {
  scope: string;
  invoice: InvoiceDetailResponse | null;
  draft: InvoiceReviewFormDraft | null;
  baselineKey: string;
  loadError: ApiClientError | Error | null;
  saveError: string | null;
  decisionError: string | null;
  conflict: ConcurrencyConflictState | null;
  validation: ReviewFormValidationResult;
  isSlowWake: boolean;
  isSaving: boolean;
  isRevalidating: boolean;
  isSubmittingDecision: boolean;
  refreshNonce: number;
}

type ReviewAction =
  | { type: "INIT_SCOPE"; scope: string; cached: InvoiceDetailResponse | null }
  | { type: "FETCH_SUCCESS"; scope: string; invoice: InvoiceDetailResponse; preserveDirtyDraft: boolean }
  | { type: "FETCH_ERROR"; scope: string; error: ApiClientError | Error }
  | { type: "SET_SLOW_WAKE"; scope: string; value: boolean }
  | { type: "EDIT_DRAFT"; scope: string; updater: React.SetStateAction<InvoiceReviewFormDraft | null> }
  | { type: "SET_VALIDATION"; scope: string; result: ReviewFormValidationResult; saveError?: string | null }
  | { type: "SAVE_START"; scope: string }
  | { type: "SAVE_SUCCESS"; scope: string; invoice: InvoiceDetailResponse }
  | { type: "SAVE_CONFLICT"; scope: string; conflict: ConcurrencyConflictState; saveError: string }
  | { type: "SAVE_ERROR"; scope: string; message: string }
  | { type: "REVALIDATE_START"; scope: string }
  | { type: "REVALIDATE_DONE"; scope: string; invoice?: InvoiceDetailResponse; error?: string; preserveDirtyDraft?: boolean }
  | { type: "DISCARD_CHANGES"; scope: string }
  | { type: "RELOAD"; scope: string }
  | { type: "SYNC_BASELINE"; scope: string; invoice: InvoiceDetailResponse }
  | { type: "CLEAR_SAVE_ERROR"; scope: string }
  | { type: "DECISION_START"; scope: string }
  | { type: "DECISION_SUCCESS"; scope: string; invoice: InvoiceDetailResponse }
  | { type: "DECISION_ERROR"; scope: string; message: string; canonicalInvoice?: InvoiceDetailResponse }
  | { type: "CLEAR_DECISION_ERROR"; scope: string };

function createInitialScopeState(
  scope: string,
  cached: InvoiceDetailResponse | null,
  refreshNonce = 0,
): ReviewReducerState {
  return {
    scope,
    invoice: cached,
    draft: cached ? buildDraftFromDetail(cached) : null,
    baselineKey: cached ? `${cached.id}:${cached.updated_at}` : "",
    loadError: null,
    saveError: null,
    decisionError: null,
    conflict: null,
    validation: EMPTY_VALIDATION,
    isSlowWake: false,
    isSaving: false,
    isRevalidating: false,
    isSubmittingDecision: false,
    refreshNonce,
  };
}

function reviewReducer(state: ReviewReducerState, action: ReviewAction): ReviewReducerState {
  if (action.type === "INIT_SCOPE") {
    return createInitialScopeState(action.scope, action.cached);
  }
  if (action.scope !== state.scope) {
    return state;
  }

  switch (action.type) {
    case "SET_SLOW_WAKE":
      return { ...state, isSlowWake: action.value };
    case "FETCH_SUCCESS": {
      const nextKey = `${action.invoice.id}:${action.invoice.updated_at}`;
      const keepDraft = action.preserveDirtyDraft && state.draft !== null;
      return {
        ...state,
        invoice: action.invoice,
        draft: keepDraft ? state.draft : buildDraftFromDetail(action.invoice),
        baselineKey: keepDraft ? state.baselineKey : nextKey,
        loadError: null,
        isSlowWake: false,
      };
    }
    case "FETCH_ERROR":
      return { ...state, loadError: action.error, isSlowWake: false };
    case "EDIT_DRAFT": {
      const nextDraft =
        typeof action.updater === "function" ? action.updater(state.draft) : action.updater;
      return {
        ...state,
        draft: nextDraft,
        validation: state.validation.valid ? state.validation : EMPTY_VALIDATION,
      };
    }
    case "SET_VALIDATION":
      return {
        ...state,
        validation: action.result,
        saveError: action.saveError !== undefined ? action.saveError : state.saveError,
      };
    case "SAVE_START":
      return {
        ...state,
        isSaving: true,
        saveError: null,
        conflict: null,
      };
    case "SAVE_SUCCESS": {
      const nextKey = `${action.invoice.id}:${action.invoice.updated_at}`;
      return {
        ...state,
        isSaving: false,
        isSlowWake: false,
        invoice: action.invoice,
        draft: buildDraftFromDetail(action.invoice),
        baselineKey: nextKey,
        validation: EMPTY_VALIDATION,
        saveError: null,
        conflict: null,
      };
    }
    case "SAVE_CONFLICT":
      return {
        ...state,
        isSaving: false,
        isSlowWake: false,
        conflict: action.conflict,
        saveError: action.saveError,
      };
    case "SAVE_ERROR":
      return {
        ...state,
        isSaving: false,
        isSlowWake: false,
        saveError: action.message,
      };
    case "REVALIDATE_START":
      return { ...state, isRevalidating: true, saveError: null };
    case "REVALIDATE_DONE": {
      if (action.error) {
        return { ...state, isRevalidating: false, saveError: action.error };
      }
      if (!action.invoice) {
        return { ...state, isRevalidating: false };
      }
      if (action.preserveDirtyDraft) {
        return { ...state, isRevalidating: false, invoice: action.invoice };
      }
      const nextKey = `${action.invoice.id}:${action.invoice.updated_at}`;
      return {
        ...state,
        isRevalidating: false,
        invoice: action.invoice,
        draft: buildDraftFromDetail(action.invoice),
        baselineKey: nextKey,
        validation: EMPTY_VALIDATION,
        saveError: null,
        conflict: null,
      };
    }
    case "DISCARD_CHANGES":
      if (!state.invoice) return state;
      return {
        ...state,
        draft: buildDraftFromDetail(state.invoice),
        baselineKey: `${state.invoice.id}:${state.invoice.updated_at}`,
        validation: EMPTY_VALIDATION,
        saveError: null,
        conflict: null,
      };
    case "RELOAD":
      return {
        ...createInitialScopeState(state.scope, null, state.refreshNonce + 1),
      };
    case "SYNC_BASELINE":
      return {
        ...state,
        invoice: action.invoice,
        baselineKey: `${action.invoice.id}:${action.invoice.updated_at}`,
        draft: state.draft ?? buildDraftFromDetail(action.invoice),
        conflict: null,
        saveError: null,
      };
    case "CLEAR_SAVE_ERROR":
      return { ...state, saveError: null };
    case "DECISION_START":
      return { ...state, isSubmittingDecision: true, decisionError: null };
    case "DECISION_SUCCESS": {
      const nextKey = `${action.invoice.id}:${action.invoice.updated_at}`;
      return {
        ...state,
        isSubmittingDecision: false,
        isSlowWake: false,
        invoice: action.invoice,
        draft: buildDraftFromDetail(action.invoice),
        baselineKey: nextKey,
        validation: EMPTY_VALIDATION,
        saveError: null,
        decisionError: null,
        conflict: null,
      };
    }
    case "DECISION_ERROR": {
      if (action.canonicalInvoice) {
        const nextKey = `${action.canonicalInvoice.id}:${action.canonicalInvoice.updated_at}`;
        return {
          ...state,
          isSubmittingDecision: false,
          isSlowWake: false,
          invoice: action.canonicalInvoice,
          draft: buildDraftFromDetail(action.canonicalInvoice),
          baselineKey: nextKey,
          decisionError: action.message,
        };
      }
      return {
        ...state,
        isSubmittingDecision: false,
        isSlowWake: false,
        decisionError: action.message,
      };
    }
    case "CLEAR_DECISION_ERROR":
      return { ...state, decisionError: null };
    default:
      return state;
  }
}

export function useInvoiceReview(invoiceId: string | undefined): UseInvoiceReviewResult {
  const { mode, user, isInitializing } = useAuth();
  const { resetVersion } = useDemoSandbox();
  const { toast } = useToast();

  const userId = user?.id ?? null;
  const scopeIdentity = isInitializing
    ? `initializing:${invoiceId ?? ""}`
    : `${mode}:${userId ?? "anon"}:${resetVersion}:${invoiceId ?? ""}`;
  const cacheKey =
    !isInitializing && invoiceId
      ? buildDetailCacheKey(mode, userId, resetVersion, invoiceId)
      : null;

  const cachedInitial = cacheKey
    ? workspaceCache.get<InvoiceDetailResponse>(cacheKey) ?? null
    : null;

  const [state, dispatch] = React.useReducer(
    reviewReducer,
    undefined,
    () => createInitialScopeState(scopeIdentity, cachedInitial),
  );

  // Sync reducer state cleanly when scope changes (route param / workspace switch).
  if (state.scope !== scopeIdentity) {
    dispatch({ type: "INIT_SCOPE", scope: scopeIdentity, cached: cachedInitial });
  }

  const saveInFlightRef = React.useRef(false);
  const decisionInFlightRef = React.useRef(false);
  const mountedRef = React.useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const isDirty = React.useMemo(() => {
    if (!state.invoice || !state.draft) return false;
    const baseSerialized = serializeDraftForDirtyCheck(buildDraftFromDetail(state.invoice));
    const draftSerialized = serializeDraftForDirtyCheck(state.draft);
    return baseSerialized !== draftSerialized;
  }, [state.draft, state.invoice]);

  const isDirtyRef = React.useRef(isDirty);
  React.useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  const staleServerUpdated =
    Boolean(state.invoice) &&
    Boolean(state.baselineKey) &&
    `${state.invoice!.id}:${state.invoice!.updated_at}` !== state.baselineKey &&
    isDirty;

  React.useEffect(() => {
    if (isInitializing || !invoiceId || !cacheKey) return;

    if (mode === "demo") {
      const localDemo = getDemoSandboxExtractedDetail(invoiceId);
      if (localDemo) {
        workspaceCache.set(cacheKey, localDemo);
        queueMicrotask(() => {
          if (!mountedRef.current) return;
          dispatch({
            type: "FETCH_SUCCESS",
            scope: scopeIdentity,
            invoice: localDemo,
            preserveDirtyDraft: isDirtyRef.current,
          });
        });
        return;
      }
    }

    const controller = new AbortController();
    let cancelled = false;

    void getInvoiceDetail(mode, invoiceId, {
      signal: controller.signal,
      onSlowRequest: () => {
        if (!cancelled && mountedRef.current) {
          dispatch({ type: "SET_SLOW_WAKE", scope: scopeIdentity, value: true });
        }
      },
    })
      .then((fetched) => {
        if (cancelled || !mountedRef.current) return;
        const resolved =
          mode === "demo" ? applyDemoSandboxToInvoiceDetail(invoiceId, fetched) : fetched;
        if (!resolved) {
          dispatch({
            type: "FETCH_ERROR",
            scope: scopeIdentity,
            error: new ApiClientError(404, "INVOICE_NOT_FOUND", "Invoice not found in this workspace."),
          });
          return;
        }
        workspaceCache.set(cacheKey, resolved);
        dispatch({
          type: "FETCH_SUCCESS",
          scope: scopeIdentity,
          invoice: resolved,
          preserveDirtyDraft: isDirtyRef.current,
        });
      })
      .catch((err: unknown) => {
        if (cancelled || !mountedRef.current) return;
        if (err instanceof ApiClientError && err.code === "REQUEST_ABORTED") return;
        dispatch({
          type: "FETCH_ERROR",
          scope: scopeIdentity,
          error: err instanceof ApiClientError ? err : new Error("Unable to load invoice details."),
        });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [cacheKey, invoiceId, isInitializing, mode, scopeIdentity, state.refreshNonce]);

  const currentInvoice = state.scope === scopeIdentity ? state.invoice : cachedInitial;
  const currentDraft =
    state.scope === scopeIdentity
      ? state.draft
      : cachedInitial
        ? buildDraftFromDetail(cachedInitial)
        : null;
  const currentLoadError = state.scope === scopeIdentity ? state.loadError : null;

  const isLoading = Boolean(invoiceId) && !currentInvoice && !currentLoadError;
  const isFinalized =
    currentInvoice?.status === "approved" || currentInvoice?.status === "rejected";
  const isEditable =
    currentInvoice?.status === "needs_review" || currentInvoice?.status === "failed";

  const setDraft: React.Dispatch<React.SetStateAction<InvoiceReviewFormDraft | null>> =
    React.useCallback(
      (updater) => {
        dispatch({ type: "EDIT_DRAFT", scope: scopeIdentity, updater });
      },
      [scopeIdentity],
    );

  const saveCorrections = React.useCallback(async (): Promise<boolean> => {
    if (!invoiceId || !currentInvoice || !currentDraft || !isEditable || saveInFlightRef.current) {
      return false;
    }

    const check = validateReviewDraft(currentDraft);
    if (!check.valid) {
      dispatch({
        type: "SET_VALIDATION",
        scope: scopeIdentity,
        result: check,
        saveError: "Resolve the highlighted field formatting errors before saving.",
      });
      return false;
    }

    saveInFlightRef.current = true;
    dispatch({ type: "SAVE_START", scope: scopeIdentity });

    try {
      const payload = buildUpdatePayloadFromDraft(
        currentDraft,
        mode === "user" ? currentInvoice.updated_at : null,
      );

      if (mode === "demo") {
        const validateResp = await validateDemoSandbox(payload);
        if (!mountedRef.current) return false;
        const updatedDemo = recordDemoSandboxCorrection(currentInvoice, payload, validateResp);
        if (cacheKey) workspaceCache.set(cacheKey, updatedDemo);
        dispatch({ type: "SAVE_SUCCESS", scope: scopeIdentity, invoice: updatedDemo });
        toast({
          tone: updatedDemo.validation_status === "failed" ? "warning" : "success",
          title: "Changes saved in demo mode",
          description:
            updatedDemo.validation_status === "passed"
              ? "Server sandbox validation passed cleanly."
              : "Changes saved in session sandbox with updated validation alerts.",
        });
        return true;
      }

      const updated = await updateInvoice(invoiceId, payload, {
        onSlowRequest: () => {
          if (mountedRef.current) {
            dispatch({ type: "SET_SLOW_WAKE", scope: scopeIdentity, value: true });
          }
        },
      });
      if (!mountedRef.current) return false;
      if (cacheKey) workspaceCache.set(cacheKey, updated);
      if (userId) invalidateWorkspaceInvoiceCaches("user", userId);
      dispatch({ type: "SAVE_SUCCESS", scope: scopeIdentity, invoice: updated });
      toast({
        tone: updated.validation_status === "failed" ? "warning" : "success",
        title: "Changes saved & revalidated",
        description:
          updated.validation_status === "passed"
            ? "Deterministic validation passed with zero blocking errors."
            : "Changes saved. Review any remaining invoice issues.",
      });
      return true;
    } catch (err: unknown) {
      if (!mountedRef.current) return false;
      if (err instanceof ApiClientError && err.code === "STALE_UPDATE") {
        const detailsObj =
          err.details && typeof err.details === "object" && !Array.isArray(err.details)
            ? (err.details as Record<string, unknown>)
            : null;
        dispatch({
          type: "SAVE_CONFLICT",
          scope: scopeIdentity,
          conflict: {
            message: err.message,
            currentUpdatedAt:
              typeof detailsObj?.current_updated_at === "string"
                ? detailsObj.current_updated_at
                : null,
          },
          saveError: err.message,
        });
        return false;
      }

      const message =
        err instanceof ApiClientError
          ? err.message
          : "Unable to save corrections. Your unsaved edits remain intact.";
      dispatch({ type: "SAVE_ERROR", scope: scopeIdentity, message });
      toast({
        tone: "error",
        title: "Save failed — edits preserved",
        description: message,
      });
      return false;
    } finally {
      saveInFlightRef.current = false;
    }
  }, [cacheKey, currentDraft, currentInvoice, invoiceId, isEditable, mode, scopeIdentity, toast, userId]);

  const revalidateNow = React.useCallback(async () => {
    if (!invoiceId || !currentInvoice || !currentDraft || isFinalized || state.isRevalidating) {
      return;
    }
    dispatch({ type: "REVALIDATE_START", scope: scopeIdentity });
    try {
      if (mode === "demo") {
        const check = validateReviewDraft(currentDraft);
        if (!check.valid) {
          dispatch({
            type: "SET_VALIDATION",
            scope: scopeIdentity,
            result: check,
            saveError: "Fix malformed inputs before running validation.",
          });
          dispatch({ type: "REVALIDATE_DONE", scope: scopeIdentity });
          return;
        }
        const payload = buildUpdatePayloadFromDraft(currentDraft);
        const validateResp = await validateDemoSandbox(payload);
        if (!mountedRef.current) return;
        const updatedDemo = recordDemoSandboxCorrection(currentInvoice, payload, validateResp);
        if (cacheKey) workspaceCache.set(cacheKey, updatedDemo);
        dispatch({ type: "REVALIDATE_DONE", scope: scopeIdentity, invoice: updatedDemo });
        toast({
          tone: validateResp.validation_status === "passed" ? "success" : "warning",
          title: "Checks complete",
          description: `Validation status: ${validateResp.validation_status}.`,
        });
        return;
      }

      const updated = await revalidateInvoice(invoiceId);
      if (!mountedRef.current) return;
      if (cacheKey) workspaceCache.set(cacheKey, updated);
      if (!isDirtyRef.current && userId) {
        invalidateWorkspaceInvoiceCaches("user", userId);
      }
      dispatch({
        type: "REVALIDATE_DONE",
        scope: scopeIdentity,
        invoice: updated,
        preserveDirtyDraft: isDirtyRef.current,
      });
      toast({
        tone: updated.validation_status === "passed" ? "success" : "warning",
        title: "Validation refreshed",
        description: updated.validation_status === "passed" ? "No issues found. Review the invoice before approving." : "Review the highlighted issues before approving.",
      });
    } catch (err: unknown) {
      if (!mountedRef.current) return;
      dispatch({
        type: "REVALIDATE_DONE",
        scope: scopeIdentity,
        error: err instanceof ApiClientError ? err.message : "Could not run validation.",
      });
    }
  }, [cacheKey, currentDraft, currentInvoice, invoiceId, isFinalized, mode, scopeIdentity, state.isRevalidating, toast, userId]);

  const discardChanges = React.useCallback(() => {
    dispatch({ type: "DISCARD_CHANGES", scope: scopeIdentity });
  }, [scopeIdentity]);

  const reloadFromServer = React.useCallback(() => {
    dispatch({ type: "RELOAD", scope: scopeIdentity });
  }, [scopeIdentity]);

  const syncBaselineKeepEdits = React.useCallback(async () => {
    if (!invoiceId || mode !== "user") return;
    try {
      const latest = await getInvoiceDetail("user", invoiceId);
      if (!mountedRef.current) return;
      if (cacheKey) workspaceCache.set(cacheKey, latest);
      dispatch({ type: "SYNC_BASELINE", scope: scopeIdentity, invoice: latest });
      toast({
        tone: "info",
        title: "Latest server baseline loaded",
        description:
          "Your unsaved edits were preserved. Review the updated record and click Save Changes to overwrite.",
      });
    } catch (err: unknown) {
      dispatch({
        type: "SAVE_ERROR",
        scope: scopeIdentity,
        message:
          err instanceof ApiClientError ? err.message : "Could not refresh baseline from server.",
      });
    }
  }, [cacheKey, invoiceId, mode, scopeIdentity, toast]);

  const clearSaveError = React.useCallback(() => {
    dispatch({ type: "CLEAR_SAVE_ERROR", scope: scopeIdentity });
  }, [scopeIdentity]);

  const clearDecisionError = React.useCallback(() => {
    dispatch({ type: "CLEAR_DECISION_ERROR", scope: scopeIdentity });
  }, [scopeIdentity]);

  const invalidateUserRelatedCachesAfterDecision = React.useCallback(() => {
    if (!userId) return;
    workspaceCache.invalidatePrefix(`user:${userId}:invoices:`);
    workspaceCache.invalidatePrefix(`user:${userId}:dashboard:`);
    for (const key of workspaceCache.keys()) {
      if (
        key.startsWith(`user:${userId}:invoice-detail:`) &&
        key !== cacheKey
      ) {
        workspaceCache.delete(key);
      }
    }
  }, [cacheKey, userId]);

  const approveInvoiceNow = React.useCallback(
    async (
      payload: Omit<InvoiceApproveRequest, "expected_updated_at"> = {},
    ): Promise<boolean> => {
      if (
        !invoiceId ||
        !currentInvoice ||
        decisionInFlightRef.current ||
        saveInFlightRef.current
      ) {
        return false;
      }

      if (isDirtyRef.current) {
        dispatch({
          type: "DECISION_ERROR",
          scope: scopeIdentity,
          message:
            "Save your changes so the amounts can be checked before approving.",
        });
        return false;
      }

      decisionInFlightRef.current = true;
      dispatch({ type: "DECISION_START", scope: scopeIdentity });

      try {
        if (mode === "demo") {
          const updatedDemo = recordDemoSandboxDecision(currentInvoice, {
            action: "approve",
            payload,
          });
          if (cacheKey) workspaceCache.set(cacheKey, updatedDemo);
          dispatch({
            type: "DECISION_SUCCESS",
            scope: scopeIdentity,
            invoice: updatedDemo,
          });
          toast({
            tone: "success",
            title: "Simulated Demo Approval",
            description: `${updatedDemo.invoice_number ?? updatedDemo.original_filename} approved in demo mode.`,
          });
          return true;
        }

        const updated = await approveInvoice(
          invoiceId,
          {
            ...payload,
            expected_updated_at: currentInvoice.updated_at,
          },
          {
            onSlowRequest: () => {
              if (mountedRef.current) {
                dispatch({ type: "SET_SLOW_WAKE", scope: scopeIdentity, value: true });
              }
            },
          },
        );
        if (!mountedRef.current) return false;
        if (cacheKey) workspaceCache.set(cacheKey, updated);
        invalidateUserRelatedCachesAfterDecision();
        dispatch({
          type: "DECISION_SUCCESS",
          scope: scopeIdentity,
          invoice: updated,
        });
        toast({
          tone: "success",
          title: "Invoice approved",
          description: `${updated.invoice_number ?? updated.original_filename} is now locked in Approved state.`,
        });
        return true;
      } catch (err: unknown) {
        if (!mountedRef.current) return false;
        let canonical: InvoiceDetailResponse | undefined;
        if (
          mode === "user" &&
          err instanceof ApiClientError &&
          err.status === 409
        ) {
          try {
            canonical = await getInvoiceDetail("user", invoiceId);
            if (cacheKey) workspaceCache.set(cacheKey, canonical);
            invalidateUserRelatedCachesAfterDecision();
          } catch {
            // Preserve backend conflict error message even if canonical refresh fails.
          }
        }
        const message =
          err instanceof ApiClientError ? err.message : "Unable to approve invoice.";
        if (!mountedRef.current) return false;
        dispatch({
          type: "DECISION_ERROR",
          scope: scopeIdentity,
          message,
          canonicalInvoice: canonical,
        });
        toast({
          tone: "error",
          title: "Approval blocked",
          description: message,
        });
        return false;
      } finally {
        decisionInFlightRef.current = false;
      }
    },
    [
      cacheKey,
      currentInvoice,
      invalidateUserRelatedCachesAfterDecision,
      invoiceId,
      mode,
      scopeIdentity,
      toast,
    ],
  );

  const rejectInvoiceNow = React.useCallback(
    async (rejectionReason: string): Promise<boolean> => {
      if (
        !invoiceId ||
        !currentInvoice ||
        decisionInFlightRef.current ||
        saveInFlightRef.current
      ) {
        return false;
      }

      const cleaned = rejectionReason.trim();
      if (cleaned.length < 5) {
        dispatch({
          type: "DECISION_ERROR",
          scope: scopeIdentity,
          message: "Rejection reason must contain at least 5 characters.",
        });
        return false;
      }

      decisionInFlightRef.current = true;
      dispatch({ type: "DECISION_START", scope: scopeIdentity });

      try {
        if (mode === "demo") {
          const updatedDemo = recordDemoSandboxDecision(currentInvoice, {
            action: "reject",
            payload: { rejection_reason: cleaned },
          });
          if (cacheKey) workspaceCache.set(cacheKey, updatedDemo);
          dispatch({
            type: "DECISION_SUCCESS",
            scope: scopeIdentity,
            invoice: updatedDemo,
          });
          toast({
            tone: "info",
            title: "Simulated Demo Rejection",
            description: `${updatedDemo.invoice_number ?? updatedDemo.original_filename} rejected in demo mode.`,
          });
          return true;
        }

        const updated = await rejectInvoice(
          invoiceId,
          {
            rejection_reason: cleaned,
            expected_updated_at: currentInvoice.updated_at,
          },
          {
            onSlowRequest: () => {
              if (mountedRef.current) {
                dispatch({ type: "SET_SLOW_WAKE", scope: scopeIdentity, value: true });
              }
            },
          },
        );
        if (!mountedRef.current) return false;
        if (cacheKey) workspaceCache.set(cacheKey, updated);
        invalidateUserRelatedCachesAfterDecision();
        dispatch({
          type: "DECISION_SUCCESS",
          scope: scopeIdentity,
          invoice: updated,
        });
        toast({
          tone: "info",
          title: "Invoice rejected",
          description: `${updated.invoice_number ?? updated.original_filename} has been permanently locked as Rejected.`,
        });
        return true;
      } catch (err: unknown) {
        if (!mountedRef.current) return false;
        let canonical: InvoiceDetailResponse | undefined;
        if (
          mode === "user" &&
          err instanceof ApiClientError &&
          err.status === 409
        ) {
          try {
            canonical = await getInvoiceDetail("user", invoiceId);
            if (cacheKey) workspaceCache.set(cacheKey, canonical);
            invalidateUserRelatedCachesAfterDecision();
          } catch {
            // Preserve server rejection error message cleanly.
          }
        }
        const message =
          err instanceof ApiClientError ? err.message : "Unable to reject invoice.";
        if (!mountedRef.current) return false;
        dispatch({
          type: "DECISION_ERROR",
          scope: scopeIdentity,
          message,
          canonicalInvoice: canonical,
        });
        toast({
          tone: "error",
          title: "Rejection failed",
          description: message,
        });
        return false;
      } finally {
        decisionInFlightRef.current = false;
      }
    },
    [
      cacheKey,
      currentInvoice,
      invalidateUserRelatedCachesAfterDecision,
      invoiceId,
      mode,
      scopeIdentity,
      toast,
    ],
  );

  return {
    mode,
    userId,
    invoice: currentInvoice,
    draft: currentDraft,
    isLoading,
    isSlowWake: state.scope === scopeIdentity ? state.isSlowWake : false,
    isSaving: state.scope === scopeIdentity ? state.isSaving : false,
    isRevalidating: state.scope === scopeIdentity ? state.isRevalidating : false,
    isSubmittingDecision:
      state.scope === scopeIdentity ? state.isSubmittingDecision : false,
    loadError: currentLoadError,
    saveError: state.scope === scopeIdentity ? state.saveError : null,
    decisionError: state.scope === scopeIdentity ? state.decisionError : null,
    concurrencyConflict: state.scope === scopeIdentity ? state.conflict : null,
    staleServerUpdated,
    validationErrors: state.scope === scopeIdentity ? state.validation : EMPTY_VALIDATION,
    isEditable,
    isFinalized,
    isDirty,
    setDraft,
    saveCorrections,
    revalidateNow,
    approveInvoiceNow,
    rejectInvoiceNow,
    discardChanges,
    reloadFromServer,
    syncBaselineKeepEdits,
    clearSaveError,
    clearDecisionError,
  };
}

export type { LineItemFieldErrors };
