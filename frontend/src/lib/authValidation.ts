import { ApiClientError } from "@/lib/api";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const FULL_NAME_MIN_LENGTH = 2;
export const FULL_NAME_MAX_LENGTH = 120;
export const RESET_TOKEN_MIN_LENGTH = 16;
export const RESET_TOKEN_MAX_LENGTH = 256;

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ASCII_LETTER_PATTERN = /[A-Za-z]/;
const ASCII_DIGIT_PATTERN = /[0-9]/;

export interface PasswordRulesEvaluation {
  minLength: boolean;
  maxLength: boolean;
  hasLetter: boolean;
  hasDigit: boolean;
  hasNullByte: boolean;
  isValid: boolean;
}

export function normalizeEmailInput(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizeFullNameInput(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function validateEmail(rawEmail: string): string | null {
  const email = normalizeEmailInput(rawEmail);
  if (!email) {
    return "Enter your work email address.";
  }
  if (email.includes("\0") || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return "Enter a valid work email address (for example, name@company.com).";
  }
  return null;
}

export function validateFullName(rawFullName: string): string | null {
  if (rawFullName.includes("\0")) {
    return "Full name contains unsupported characters.";
  }
  const normalized = normalizeFullNameInput(rawFullName);
  if (!normalized) {
    return "Enter your full name.";
  }
  if (normalized.length < FULL_NAME_MIN_LENGTH) {
    return `Full name must be at least ${FULL_NAME_MIN_LENGTH} characters.`;
  }
  if (normalized.length > FULL_NAME_MAX_LENGTH) {
    return `Full name must not exceed ${FULL_NAME_MAX_LENGTH} characters.`;
  }
  return null;
}

export function evaluatePasswordRules(password: string): PasswordRulesEvaluation {
  const minLength = password.length >= PASSWORD_MIN_LENGTH;
  const maxLength = password.length <= PASSWORD_MAX_LENGTH;
  const hasLetter = ASCII_LETTER_PATTERN.test(password);
  const hasDigit = ASCII_DIGIT_PATTERN.test(password);
  const hasNullByte = password.includes("\0");

  return {
    minLength,
    maxLength,
    hasLetter,
    hasDigit,
    hasNullByte,
    isValid: minLength && maxLength && hasLetter && hasDigit && !hasNullByte,
  };
}

export function validateNewPassword(password: string): string | null {
  if (!password) {
    return "Enter a password.";
  }
  const rules = evaluatePasswordRules(password);
  if (rules.hasNullByte) {
    return "Password contains unsupported characters.";
  }
  if (!rules.minLength) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (!rules.maxLength) {
    return `Password must not exceed ${PASSWORD_MAX_LENGTH} characters.`;
  }
  if (!rules.hasLetter || !rules.hasDigit) {
    return "Password must include at least one letter and one number.";
  }
  return null;
}

export function validatePasswordConfirmation(
  password: string,
  confirmPassword: string,
): string | null {
  if (!confirmPassword) {
    return "Confirm your password.";
  }
  if (password !== confirmPassword) {
    return "Passwords do not match.";
  }
  return null;
}

export function validateLoginPassword(password: string): string | null {
  if (!password) {
    return "Enter your password.";
  }
  if (password.includes("\0")) {
    return "Password contains unsupported characters.";
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Password must not exceed ${PASSWORD_MAX_LENGTH} characters.`;
  }
  return null;
}

export function isValidResetTokenFormat(token: string | null): token is string {
  if (!token) {
    return false;
  }
  const trimmed = token.trim();
  if (!trimmed || trimmed.includes("\0") || /\s/.test(trimmed)) {
    return false;
  }
  return (
    trimmed.length >= RESET_TOKEN_MIN_LENGTH &&
    trimmed.length <= RESET_TOKEN_MAX_LENGTH
  );
}

export interface MappedAuthError {
  code: string;
  message: string;
  isRateLimited: boolean;
  isDuplicateEmail: boolean;
  isInvalidResetToken: boolean;
}

export function mapAuthErrorMessage(
  error: unknown,
  fallbackMessage = "Unable to complete authentication. Please try again.",
): MappedAuthError {
  if (error instanceof ApiClientError) {
    if (error.isTimeout) {
      return {
        code: "REQUEST_TIMEOUT",
        message:
          "The authentication server is waking up or timed out. Wait a moment and try again.",
        isRateLimited: false,
        isDuplicateEmail: false,
        isInvalidResetToken: false,
      };
    }

    if (error.isRateLimited || error.code === "RATE_LIMITED") {
      return {
        code: "RATE_LIMITED",
        message:
          error.message ||
          "Too many authentication attempts. Wait a short while before trying again.",
        isRateLimited: true,
        isDuplicateEmail: false,
        isInvalidResetToken: false,
      };
    }

    switch (error.code) {
      case "INVALID_CREDENTIALS":
        return {
          code: error.code,
          message: "Invalid email or password.",
          isRateLimited: false,
          isDuplicateEmail: false,
          isInvalidResetToken: false,
        };
      case "EMAIL_ALREADY_REGISTERED":
        return {
          code: error.code,
          message:
            "An account with this email already exists. Sign in instead or reset your password.",
          isRateLimited: false,
          isDuplicateEmail: true,
          isInvalidResetToken: false,
        };
      case "INVALID_OR_EXPIRED_RESET_TOKEN":
        return {
          code: error.code,
          message:
            "This password reset link is invalid, expired, or has already been used.",
          isRateLimited: false,
          isDuplicateEmail: false,
          isInvalidResetToken: true,
        };
      case "CSRF_VALIDATION_FAILED":
        return {
          code: error.code,
          message:
            "Your browser security check could not be verified. Reload the page and try again.",
          isRateLimited: false,
          isDuplicateEmail: false,
          isInvalidResetToken: false,
        };
      case "VALIDATION_ERROR":
        return {
          code: error.code,
          message:
            error.message || "Check the highlighted fields and try again.",
          isRateLimited: false,
          isDuplicateEmail: false,
          isInvalidResetToken: false,
        };
      default:
        return {
          code: error.code || "AUTH_ERROR",
          message: error.message || fallbackMessage,
          isRateLimited: false,
          isDuplicateEmail: false,
          isInvalidResetToken: false,
        };
    }
  }

  if (error instanceof TypeError || error instanceof DOMException) {
    return {
      code: "NETWORK_ERROR",
      message:
        "Network error reaching the authentication service. Check your connection and try again.",
      isRateLimited: false,
      isDuplicateEmail: false,
      isInvalidResetToken: false,
    };
  }

  return {
    code: "UNKNOWN_ERROR",
    message: fallbackMessage,
    isRateLimited: false,
    isDuplicateEmail: false,
    isInvalidResetToken: false,
  };
}
