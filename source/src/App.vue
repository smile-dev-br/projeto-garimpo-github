<template>
  <router-view />
</template>

<script setup>
import { onMounted } from 'vue'

// The opening screen (index.html, elements/abertura.svg) stays at least this long, so it
// is seen even when the app loads fast, then fades out.
const MIN_OPENING_MS = 1200

onMounted(() => {
  const opening = document.getElementById('abertura')
  if (!opening) return
  const wait = Math.max(0, MIN_OPENING_MS - performance.now())
  setTimeout(() => {
    opening.classList.add('saindo')
    setTimeout(() => opening.remove(), 600)
  }, wait)
})
</script>
