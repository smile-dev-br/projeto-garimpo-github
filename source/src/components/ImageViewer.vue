<template>
  <Teleport to="body">
    <div
      v-if="src"
      class="image-viewer"
      role="dialog"
      aria-label="Imagem em tela cheia. Toque para fechar."
      @click="onClick"
      @touchstart="onTouchStart"
      @touchmove.prevent="onTouchMove"
      @touchend="onTouchEnd"
      @wheel.prevent="onWheel"
    >
      <img
        :src="src"
        :alt="alt"
        :style="{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }"
        draggable="false"
      />
    </div>
  </Teleport>
</template>

<script setup>
import { onBeforeUnmount, reactive, watch } from 'vue'

// A README image full screen, over everything, on black. Tap closes; pinch (or the mouse
// wheel) zooms; with zoom, one finger moves the image.
const props = defineProps({
  src: { type: String, default: '' },
  alt: { type: String, default: '' },
})
const emit = defineEmits(['close'])

const MAX_SCALE = 5
const view = reactive({ scale: 1, x: 0, y: 0 })
// What the fingers started from, and whether this touch moved anything (then it is not
// a tap, and must not close).
let gesture = null
let moved = false

const distance = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
const clamp = (value) => Math.min(Math.max(value, 1), MAX_SCALE)

function reset() {
  Object.assign(view, { scale: 1, x: 0, y: 0 })
}

function onTouchStart(event) {
  const touches = [...event.touches]
  if (touches.length === 1) moved = false
  gesture =
    touches.length >= 2
      ? { pinch: distance(touches), scale: view.scale }
      : { x: touches[0].clientX, y: touches[0].clientY, startX: view.x, startY: view.y }
}

function onTouchMove(event) {
  const touches = [...event.touches]
  if (!gesture) return
  if (touches.length >= 2 && gesture.pinch) {
    view.scale = clamp((gesture.scale * distance(touches)) / gesture.pinch)
    moved = true
  } else if (touches.length === 1 && gesture.x !== undefined) {
    const dx = touches[0].clientX - gesture.x
    const dy = touches[0].clientY - gesture.y
    if (Math.hypot(dx, dy) > 8) moved = true
    if (view.scale > 1) {
      view.x = gesture.startX + dx
      view.y = gesture.startY + dy
    }
  }
}

function onTouchEnd(event) {
  // Lifting one finger of a pinch: the other one carries on moving the image.
  if (event.touches.length === 1) onTouchStart(event)
  else gesture = null
  if (view.scale <= 1.02) reset()
}

function onWheel(event) {
  view.scale = clamp(view.scale * (event.deltaY < 0 ? 1.15 : 1 / 1.15))
  if (view.scale <= 1.02) reset()
}

function onClick() {
  if (moved) {
    moved = false
    return
  }
  emit('close')
}

function onKey(event) {
  if (event.key === 'Escape') emit('close')
}

watch(
  () => props.src,
  (src) => {
    reset()
    moved = false
    if (src) window.addEventListener('keydown', onKey)
    else window.removeEventListener('keydown', onKey)
  },
  { immediate: true },
)
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<style scoped>
.image-viewer {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #000;
  overflow: hidden;
  touch-action: none;
  cursor: zoom-out;
}

.image-viewer img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  transform-origin: center;
  user-select: none;
}
</style>
