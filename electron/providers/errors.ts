import type { ProviderErrorKind, ProviderErrorShape } from '@shared/ipc'

/**
 * Typed error surfaced from the provider layer. Callers (and, after IPC
 * serialization, the renderer) can branch on `kind` instead of parsing raw
 * network failures.
 */
export class ProviderError extends Error {
  readonly kind: ProviderErrorKind

  constructor(kind: ProviderErrorKind, message: string) {
    super(message)
    this.name = 'ProviderError'
    this.kind = kind
  }

  toShape(): ProviderErrorShape {
    return { kind: this.kind, message: this.message }
  }
}

export function isProviderError(e: unknown): e is ProviderError {
  return e instanceof ProviderError
}
