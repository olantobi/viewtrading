import { describe, it, expect } from 'vitest'
import { mergeIntervals, subtractIntervals } from './intervals'

describe('mergeIntervals', () => {
  it('merges overlapping intervals', () => {
    expect(mergeIntervals([{ from: 0, to: 100 }, { from: 50, to: 150 }])).toEqual([
      { from: 0, to: 150 }
    ])
  })

  it('merges touching intervals', () => {
    expect(mergeIntervals([{ from: 0, to: 100 }, { from: 100, to: 200 }])).toEqual([
      { from: 0, to: 200 }
    ])
  })

  it('keeps disjoint intervals separate and sorted', () => {
    expect(
      mergeIntervals([{ from: 300, to: 400 }, { from: 0, to: 100 }])
    ).toEqual([{ from: 0, to: 100 }, { from: 300, to: 400 }])
  })

  it('drops invalid intervals', () => {
    expect(mergeIntervals([{ from: 100, to: 50 }])).toEqual([])
  })

  it('handles empty input', () => {
    expect(mergeIntervals([])).toEqual([])
  })
})

describe('subtractIntervals', () => {
  it('returns the whole range when nothing is covered', () => {
    expect(subtractIntervals({ from: 0, to: 100 }, [])).toEqual([{ from: 0, to: 100 }])
  })

  it('returns nothing when fully covered', () => {
    expect(subtractIntervals({ from: 10, to: 90 }, [{ from: 0, to: 100 }])).toEqual([])
  })

  it('finds a gap in the middle', () => {
    expect(
      subtractIntervals({ from: 0, to: 300 }, [{ from: 0, to: 100 }, { from: 200, to: 300 }])
    ).toEqual([{ from: 100, to: 200 }])
  })

  it('finds leading and trailing gaps', () => {
    expect(subtractIntervals({ from: 0, to: 300 }, [{ from: 100, to: 200 }])).toEqual([
      { from: 0, to: 100 },
      { from: 200, to: 300 }
    ])
  })

  it('clips coverage that extends beyond the range', () => {
    expect(
      subtractIntervals({ from: 50, to: 150 }, [{ from: 0, to: 80 }, { from: 120, to: 500 }])
    ).toEqual([{ from: 80, to: 120 }])
  })

  it('handles unsorted, overlapping coverage', () => {
    expect(
      subtractIntervals({ from: 0, to: 400 }, [
        { from: 300, to: 350 },
        { from: 0, to: 100 },
        { from: 80, to: 150 }
      ])
    ).toEqual([
      { from: 150, to: 300 },
      { from: 350, to: 400 }
    ])
  })

  it('is empty on second pass after merging the fetched gap (idempotent cache)', () => {
    const range = { from: 0, to: 500 }
    const firstGaps = subtractIntervals(range, [])
    // Simulate persisting the fetched gaps as synced, then re-querying.
    const secondGaps = subtractIntervals(range, firstGaps)
    expect(secondGaps).toEqual([])
  })
})
