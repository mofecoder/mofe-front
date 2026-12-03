<script setup lang="ts">
// useToast の queue の先頭を 1 つずつ表示する
const { queue } = useToast()
const current = computed(() => queue.value[0])

function onUpdate(open: boolean) {
  if (!open) queue.value.shift()
}
</script>

<template>
  <!-- key を変えて、次のトーストのたびにタイマーを最初からにする -->
  <v-snackbar
    :key="current?.id"
    :model-value="!!current"
    :color="current?.color"
    :timeout="current?.color === 'error' ? 8000 : 4000"
    location="bottom"
    multi-line
    @update:model-value="onUpdate"
  >
    {{ current?.text }}
    <template #actions>
      <v-btn
        variant="text"
        aria-label="閉じる"
        icon="mdi-close"
        @click="onUpdate(false)"
      />
    </template>
  </v-snackbar>
</template>
