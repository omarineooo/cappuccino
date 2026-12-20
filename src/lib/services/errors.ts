/**
 * Auth failures the UI can explain in the user's language.
 * The service layer throws AuthError with one of these codes; the form turns
 * the code into a localized message (see authErrorMessage in the auth view).
 */
export type AuthErrorCode =
  | "username_taken"
  | "username_invalid"
  | "email_exists"
  | "invalid_credentials"
  | "email_not_confirmed"
  | "invalid_code"
  | "code_expired"
  | "rate_limited"
  | "email_limit"
  | "weak_password"
  | "captcha"
  | "not_configured"
  | "network"
  | "unknown";

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message?: string) {
    super(message ?? code);
    this.name = "AuthError";
    this.code = code;
  }
}

/** Normalizes anything thrown by the auth service into an AuthError. */
export function toAuthError(error: unknown): AuthError {
  if (error instanceof AuthError) return error;
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/fetch|network|failed to load/i.test(message)) return new AuthError("network", message);
  return new AuthError("unknown", message);
}
