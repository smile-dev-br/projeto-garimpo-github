import { describe, expect, it } from 'vitest'
import { swipeDirection } from '@/composables/useSwipe.js'

describe('swipeDirection', () => {
  it('ignores short drags', () => {
    expect(swipeDirection(40, -60)).toBeNull()
  })

  it('maps each direction to its action', () => {
    expect(swipeDirection(120, 10)).toBe('like')
    expect(swipeDirection(-120, 10)).toBe('dislike')
    expect(swipeDirection(10, -120)).toBe('super')
    expect(swipeDirection(10, 120)).toBe('explore')
  })

  it('uses the dominant axis on diagonals', () => {
    expect(swipeDirection(150, -100)).toBe('like')
    expect(swipeDirection(90, -140)).toBe('super')
  })
})
