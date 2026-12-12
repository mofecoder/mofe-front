<script setup lang="ts">
import {
  MAX_MEMORY_LIMIT_MB,
  MEMORY_LIMIT_STEP_MB,
  MIN_MEMORY_LIMIT_MB,
  memoryLimitRule
} from '~/constants/limits'

const value = defineModel<string>({ required: true })
</script>

<template>
  <v-text-field
    v-model="value"
    type="number"
    label="メモリ制限"
    suffix="MB"
    :min="MIN_MEMORY_LIMIT_MB"
    :max="MAX_MEMORY_LIMIT_MB"
    :step="MEMORY_LIMIT_STEP_MB"
    :hint="`${MIN_MEMORY_LIMIT_MB}〜${MAX_MEMORY_LIMIT_MB} MB（${MEMORY_LIMIT_STEP_MB} MB 刻み）`"
    :rules="[memoryLimitRule]"
    persistent-hint
  />
  <p class="text-caption mt-1">
    上限を下げるとランタイムや再帰に使えるメモリが減ります。Node のスタック設定は 256 MiB 相当です。
    PyPy で再帰 50 万段に到達した記録は 1024 MB でのもので、512 MB での動作は保証されません。
  </p>
</template>
