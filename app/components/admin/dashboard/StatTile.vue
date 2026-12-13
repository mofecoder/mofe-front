<script setup lang="ts">
withDefaults(defineProps<{
  label: string
  value: string | number
  // 値の下に出す補足
  hint?: string
  icon?: string
  // 注意を引きたいときの色 (warning / error など)。数字の横のアイコンに付ける
  color?: string
}>(), {
  hint: undefined,
  icon: undefined,
  color: undefined
})
</script>

<template>
  <v-card
    variant="tonal"
    class="h-100"
  >
    <v-card-text>
      <div class="text-body-medium text-medium-emphasis">
        {{ label }}
      </div>
      <div class="d-flex align-center ga-2 mt-1">
        <v-icon
          v-if="icon"
          :icon="icon"
          :color="color"
          size="small"
        />
        <span class="text-headline-small font-weight-medium">
          {{ typeof value === 'number' ? value.toLocaleString() : value }}
        </span>
      </div>
      <div
        v-if="hint"
        class="text-body-small text-medium-emphasis mt-1"
      >
        {{ hint }}
      </div>
    </v-card-text>
  </v-card>
</template>
