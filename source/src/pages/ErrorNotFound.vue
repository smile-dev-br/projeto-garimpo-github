<template>
  <div class="fullscreen not-found">
    <AppIcon name="compass" class="not-found-icon" />
    <h1>Nada garimpado por aqui.</h1>
    <p>Esta página não existe.</p>
    <router-link to="/" class="primary-button">Voltar a descobrir</router-link>
  </div>
</template>

<script setup>
import AppIcon from '@/components/AppIcon.vue'
</script>

<style scoped>
.not-found {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px;
  text-align: center;
  color: var(--muted);
}

.not-found-icon {
  font-size: 56px;
  color: var(--gold-ink);
}

h1 {
  margin: 16px 0 0;
  font-size: 26px;
  line-height: 1.2;
  color: var(--text);
}

p {
  margin: 0 0 18px;
  font-size: 16px;
}

.primary-button {
  text-decoration: none;
}
</style>
