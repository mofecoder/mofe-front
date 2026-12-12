<script setup lang="ts">
import {
  MAX_MEMORY_LIMIT_MB,
  MEMORY_LIMIT_STEP_MB,
  MIN_MEMORY_LIMIT_MB,
  memoryLimitRule
} from '~/constants/limits'

const value = defineModel<string>({ required: true })
defineProps<{ disabled?: boolean }>()
</script>

<template>
  <v-text-field
    v-model="value"
    type="number"
    label="メモリ制限"
    :disabled="disabled"
    suffix="MB"
    :min="MIN_MEMORY_LIMIT_MB"
    :max="MAX_MEMORY_LIMIT_MB"
    :step="MEMORY_LIMIT_STEP_MB"
    :hint="`${MIN_MEMORY_LIMIT_MB}〜${MAX_MEMORY_LIMIT_MB} MB（${MEMORY_LIMIT_STEP_MB} MB 刻み）`"
    :rules="[memoryLimitRule]"
    persistent-hint
  >
    <template #append-inner>
      <v-tooltip
        location="top"
        :max-width="360"
        open-on-focus
        open-on-click
      >
        <template #activator="{ props }">
          <v-btn
            v-bind="props"
            type="button"
            icon="mdi-information-outline"
            variant="text"
            size="x-small"
            aria-label="メモリ制限の注意事項"
          />
        </template>
        上限を下げるとランタイムや再帰に使えるメモリが減ります。Node のスタック設定は 256 MiB 相当です。
        PyPy で再帰 50 万段に到達した記録は 1024 MB でのもので、512 MB での動作は保証されません。
      </v-tooltip>
    </template>
  </v-text-field>
</template>
