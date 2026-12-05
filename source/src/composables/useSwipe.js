import { ref } from 'vue'

export const SWIPE_THRESHOLD = 85

// Pure direction rule, kept apart so it can be unit tested:
// right = like, left = dislike, up = super, down = explore.
export function swipeDirection(dx, dy, threshold = SWIPE_THRESHOLD) {
  if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return null
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'like' : 'dislike'
  return dy < 0 ? 'super' : 'explore'
}

const OUT_VECTORS = {
  like: 'translateX(130%) rotate(18deg)',
  dislike: 'translateX(-130%) rotate(-18deg)',
  super: 'translateY(-130%) rotate(8deg)',
  explore: 'translateY(130%) rotate(-5deg)',
}

export function useSwipe(onAction) {
  const transform = ref('')
  const opacity = ref(1)
  const dragging = ref(false)
  const leaving = ref(false)
  let start = null

  function onPointerDown(event) {
    if (event.target.closest('a,button')) return
    start = { x: event.clientX, y: event.clientY }
    dragging.value = true
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function onPointerMove(event) {
    if (!dragging.value) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    transform.value = `translate(${dx}px,${dy}px) rotate(${dx / 18}deg)`
  }

  function onPointerUp(event) {
    if (!dragging.value) return
    dragging.value = false
    const action = swipeDirection(event.clientX - start.x, event.clientY - start.y)
    if (action) onAction(action)
    else transform.value = ''
  }

  function onPointerCancel() {
    dragging.value = false
    transform.value = ''
  }

  function animateOut(action) {
    leaving.value = true
    transform.value = OUT_VECTORS[action]
    opacity.value = 0
    setTimeout(() => {
      leaving.value = false
      transform.value = ''
      opacity.value = 1
    }, 240)
  }

  return {
    transform,
    opacity,
    dragging,
    leaving,
    animateOut,
    handlers: {
      pointerdown: onPointerDown,
      pointermove: onPointerMove,
      pointerup: onPointerUp,
      pointercancel: onPointerCancel,
    },
  }
}
