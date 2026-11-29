export type GoogleAuthErrorKind =
  | 'cancelled_popup_request'
  | 'popup_closed_by_user'
  | 'popup_blocked'
  | 'unauthorized_domain'
  | 'network_request_failed'
  | 'operation_not_allowed'
  | 'other';

export interface GoogleAuthErrorHandlingPlan {
  kind: GoogleAuthErrorKind;
  code: string;
  shouldLogError: boolean;
  shouldTryRedirectFallback: boolean;
  shouldShowOpenInNewTab: boolean;
}

export function extractAuthErrorCode(err: unknown): string {
  if (!err || typeof err !== 'object') return '';
  const raw = (err as { code?: unknown }).code;
  return typeof raw === 'string' ? raw.trim() : '';
}

export function classifyGoogleAuthError(
  err: unknown,
  isInIframe: boolean
): GoogleAuthErrorHandlingPlan {
  const code = extractAuthErrorCode(err);

  if (code === 'auth/cancelled-popup-request') {
    return {
      kind: 'cancelled_popup_request',
      code,
      shouldLogError: false,
      shouldTryRedirectFallback: false,
      shouldShowOpenInNewTab: false,
    };
  }

  if (code === 'auth/popup-closed-by-user') {
    return {
      kind: 'popup_closed_by_user',
      code,
      shouldLogError: false,
      shouldTryRedirectFallback: false,
      shouldShowOpenInNewTab: false,
    };
  }

  if (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment'
  ) {
    return {
      kind: 'popup_blocked',
      code,
      shouldLogError: false,
      shouldTryRedirectFallback: !isInIframe,
      shouldShowOpenInNewTab: isInIframe,
    };
  }

  if (code === 'auth/unauthorized-domain') {
    return {
      kind: 'unauthorized_domain',
      code,
      shouldLogError: true,
      shouldTryRedirectFallback: false,
      shouldShowOpenInNewTab: false,
    };
  }

  if (code === 'auth/network-request-failed') {
    return {
      kind: 'network_request_failed',
      code,
      shouldLogError: true,
      shouldTryRedirectFallback: false,
      shouldShowOpenInNewTab: false,
    };
  }

  if (code === 'auth/operation-not-allowed') {
    return {
      kind: 'operation_not_allowed',
      code,
      shouldLogError: true,
      shouldTryRedirectFallback: false,
      shouldShowOpenInNewTab: false,
    };
  }

  return {
    kind: 'other',
    code,
    shouldLogError: true,
    shouldTryRedirectFallback: false,
    shouldShowOpenInNewTab: false,
  };
}
