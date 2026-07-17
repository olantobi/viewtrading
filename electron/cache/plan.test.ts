import { describe, it, expect } from 'vitest'
import { planCacheFetches } from './plan'

const BOUNDARY = 10_000

describe('planCacheFetches', () => {
  it('fetches the whole coverable range plus head on a cold request', () => {
    const plans = planCacheFetches({ from: 0, to: 12_000 }, [], BOUNDARY)
    expect(plans).toEqual([
      { range: { from: 0, to: 10_000 }, syncPortion: { from: 0, to: 10_000 } },
      { range: { from: 10_000, to: 12_000 }, syncPortion: { from: 10_000, to: 10_000 } }
    ])
  })

  it('makes no fetch for a fully-synced historical range', () => {
    const plans = planCacheFetches({ from: 0, to: 5_000 }, [{ from: 0, to: 5_000 }], BOUNDARY)
    expect(plans).toEqual([])
  })

  it('refetches only the head when the closed portion is already synced', () => {
    const plans = planCacheFetches({ from: 0, to: 12_000 }, [{ from: 0, to: 10_000 }], BOUNDARY)
    expect(plans).toEqual([
      { range: { from: 10_000, to: 12_000 }, syncPortion: { from: 10_000, to: 10_000 } }
    ])
  })

  it('fetches interior gaps plus head', () => {
    const plans = planCacheFetches(
      { from: 0, to: 12_000 },
      [{ from: 0, to: 3_000 }, { from: 6_000, to: 10_000 }],
      BOUNDARY
    )
    expect(plans).toEqual([
      { range: { from: 3_000, to: 6_000 }, syncPortion: { from: 3_000, to: 6_000 } },
      { range: { from: 10_000, to: 12_000 }, syncPortion: { from: 10_000, to: 10_000 } }
    ])
  })

  it('never marks a request entirely in the forming region as synced', () => {
    const plans = planCacheFetches({ from: 11_000, to: 12_000 }, [], BOUNDARY)
    expect(plans).toEqual([{ range: { from: 11_000, to: 12_000 }, syncPortion: null }])
  })
})
