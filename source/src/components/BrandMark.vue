<template>
  <!-- The mark comes from elements/losango-garimpo.svg, the single source for every place it shows. -->
  <img :src="losango" alt="" aria-hidden="true" draggable="false" />
</template>

<script setup>
import losango from '../../elements/losango-garimpo.svg'
</script>
