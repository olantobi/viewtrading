import { describe, it, expect } from 'vitest'
import { distanceToSegment } from './coords'

describe('distanceToSegment', () => {
  it('is zero for a point on the segment', () => {
    expect(distanceToSegment(5, 0, 0, 0, 10, 0)).toBe(0)
  })

  it('measures perpendicular distance to the segment body', () => {
    expect(distanceToSegment(5, 3, 0, 0, 10, 0)).toBe(3)
  })

  it('measures distance to the nearest endpoint when past the ends', () => {
    expect(distanceToSegment(-3, 4, 0, 0, 10, 0)).toBeCloseTo(5) // 3-4-5 triangle
  })

  it('handles a degenerate (zero-length) segment', () => {
    expect(distanceToSegment(3, 4, 0, 0, 0, 0)).toBe(5)
  })
})
