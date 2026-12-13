<script setup lang="ts">
const props = defineProps<{
  atcoderId: string | null
  rating: number | null
  text?: string
  defaultColor?: string
}>()

const atcoderColor = (rating: number | null) => {
  if (rating === null) return props.defaultColor || 'var(--mofe-accent)'
  if (rating === 0) return 'rgb(var(--v-theme-on-surface))'
  switch (Math.floor(rating / 400)) {
    case 0:
      return 'var(--mofe-rating-grey)'
    case 1:
      return 'var(--mofe-rating-brown)'
    case 2:
      return 'var(--mofe-rating-green)'
    case 3:
      return 'var(--mofe-rating-cyan)'
    case 4:
      return 'var(--mofe-rating-blue)'
    case 5:
      return 'var(--mofe-rating-yellow)'
    case 6:
      return 'var(--mofe-rating-orange)'
    default:
      return 'var(--mofe-rating-red)'
  }
}
</script>

<template>
  <a
    v-if="atcoderId"
    class="atcoder-link"
    :href="`https://atcoder.jp/users/${atcoderId}`"
    target="_blank"
    :style="{ color: atcoderColor(rating) }"
  >
    <template v-if="text">{{ text }}</template>
    <template v-else><slot /></template>
  </a>
  <span v-else>
    <template v-if="text">{{ text }}</template>
    <template v-else><slot /></template>
  </span>
</template>

<style scoped lang="scss">
.atcoder-link {
  text-decoration: none;
}
</style>
