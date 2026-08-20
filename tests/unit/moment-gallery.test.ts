import { describe, expect, it } from 'vitest'
import { nextGalleryIndex, shouldConsumeGalleryWheel } from '../../src/scripts/moment-gallery'

describe('moment gallery navigation', () => {
  it('clamps image selection to the available range', () => {
    expect(nextGalleryIndex(0, 1, 3)).toBe(1)
    expect(nextGalleryIndex(2, 1, 3)).toBe(2)
    expect(nextGalleryIndex(0, -1, 3)).toBe(0)
  })

  it('consumes a wheel gesture only when another image exists in its direction', () => {
    expect(shouldConsumeGalleryWheel({ deltaX: 0, deltaY: 40 }, 1, 3)).toBe(true)
    expect(shouldConsumeGalleryWheel({ deltaX: 0, deltaY: 40 }, 2, 3)).toBe(false)
    expect(shouldConsumeGalleryWheel({ deltaX: -40, deltaY: 2 }, 0, 3)).toBe(false)
  })
})
