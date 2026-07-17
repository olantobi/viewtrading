// Pure interval math for the candle cache. This is the most bug-prone code in
// the app (weekends/holidays mean absent candles are NOT missing candles), so it
// is kept free of I/O and covered by unit tests.
//
// Intervals are inclusive [from, to] windows of UTC epoch seconds. They describe
// *time ranges we have synced from the provider*, never the candle timestamps
// themselves — that is what makes "absent != missing" work.

export interface Interval {
  from: number
  to: number
}

/** Merge overlapping/touching intervals into a minimal sorted set. */
export function mergeIntervals(intervals: Interval[]): Interval[] {
  const valid = intervals.filter((i) => i.from <= i.to).sort((a, b) => a.from - b.from)
  const merged: Interval[] = []
  for (const cur of valid) {
    const last = merged[merged.length - 1]
    if (last && cur.from <= last.to) {
      last.to = Math.max(last.to, cur.to)
    } else {
      merged.push({ from: cur.from, to: cur.to })
    }
  }
  return merged
}

/**
 * Return the sub-ranges of `range` NOT covered by `covered`. These are the only
 * windows that must be fetched from the provider.
 */
export function subtractIntervals(range: Interval, covered: Interval[]): Interval[] {
  if (range.from > range.to) return []
  const merged = mergeIntervals(covered)
  const gaps: Interval[] = []
  let cursor = range.from

  for (const c of merged) {
    if (c.to < cursor) continue // entirely before the cursor
    if (c.from > range.to) break // past the range
    if (c.from > cursor) {
      gaps.push({ from: cursor, to: Math.min(c.from, range.to) })
    }
    cursor = Math.max(cursor, c.to)
    if (cursor >= range.to) break
  }

  if (cursor < range.to) gaps.push({ from: cursor, to: range.to })
  return gaps
}
