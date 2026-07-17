import type { ProviderErrorKind } from '@shared/ipc'

const FRIENDLY: Record<ProviderErrorKind, string> = {
  AuthError: 'OANDA token was rejected. Check it in Settings.',
  RateLimitError: 'OANDA rate limit reached. Showing cached data — retry shortly.',
  NetworkError: 'Network error contacting OANDA. Showing cached data if available.',
  InvalidResponseError: 'Unexpected response from OANDA.'
}

/**
 * Turn a raw error message (which the main process prefixes with the typed
 * ProviderError kind, e.g. "AuthError: ...") into a user-facing sentence.
 */
export function friendlyError(message: string): string {
  for (const kind of Object.keys(FRIENDLY) as ProviderErrorKind[]) {
    if (message.startsWith(`${kind}:`) || message.includes(kind)) return FRIENDLY[kind]
  }
  return message.replace(/^Error:\s*/, '')
}
