<script setup lang="ts">
import type { Difficulty } from '~/types/task'

defineProps<{
  difficulty: Difficulty
}>()

const { isDark } = useThemeMode()
const colors: Record<Difficulty, [string, string]> = {
  Milk: ['grey-darken-1', 'grey-lighten-1'],
  Assam: ['brown-darken-1', 'brown-lighten-3'],
  Benihuki: ['green-darken-2', 'green-lighten-2'],
  Ceylon: ['light-blue-darken-2', 'light-blue-lighten-2'],
  Darjeeling: ['indigo-darken-3', 'indigo-lighten-3'],
  Earlgray: ['amber-darken-2', 'yellow-lighten-2'],
  Flavor: ['deep-orange-darken-1', 'deep-orange-lighten-2'],
  ผักชี: ['red-darken-2', 'red-lighten-2']
}
</script>

<template>
  <v-chip
    :color="colors[difficulty]?.[isDark ? 1 : 0]"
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
  --v-activated-opacity: 0.2;
  border: 1px solid color-mix(in srgb, currentColor 55%, transparent);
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
