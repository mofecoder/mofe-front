<script setup lang="ts">
import type { Difficulty } from '~/types/task'

defineProps<{
  difficulty: Difficulty
}>()

const colors: Record<Difficulty, string> = {
  Milk: 'grey-darken-1',
  Assam: 'brown-darken-1',
  Benihuki: 'green-darken-2',
  Ceylon: 'light-blue-lighten-3',
  Darjeeling: 'indigo-darken-3',
  Earlgray: 'yellow-darken-1',
  Flavor: 'deep-orange-darken-1',
  ผักชี: 'red-darken-2'
}
</script>

<template>
  <v-chip
    :color="colors[difficulty]"
    class="chip"
    label
    variant="tonal"
  >
    <span class="difficulty-name">{{ difficulty }}</span>
  </v-chip>
</template>

<style lang="scss" scoped>
.difficulty-name {
  color: color-mix(in srgb, currentColor 45%, rgb(var(--v-theme-on-surface)));
}

.chip {
  display: flex;
  width: 6.5em;
  justify-content: center;
  align-items: center;
  box-sizing: border-box;
  &::before {
    content: none;
  }
}
</style>
