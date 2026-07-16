// Symbols are stored internally in OANDA format (EUR_USD) and displayed with a
// slash (EUR/USD). These two functions are the ONE place that mapping happens.

/** Supported instruments, in internal OANDA format. */
export const SYMBOLS: readonly string[] = [
  'EUR_USD',
  'GBP_USD',
  'USD_JPY',
  'GBP_JPY',
  'AUD_USD',
  'USD_CAD',
  'USD_CHF',
  'XAU_USD'
]

/** Internal (EUR_USD) → display (EUR/USD). */
export function toDisplaySymbol(symbol: string): string {
  return symbol.replace('_', '/')
}

/** Display (EUR/USD) → internal (EUR_USD). */
export function toInternalSymbol(display: string): string {
  return display.replace('/', '_').toUpperCase()
}
