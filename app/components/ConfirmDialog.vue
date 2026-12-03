<script setup lang="ts">
const { state } = useConfirm()

function answer(value: boolean) {
  state.value.resolve?.(value)
  state.value = { ...state.value, open: false, resolve: undefined }
}
</script>

<template>
  <v-dialog
    :model-value="state.open"
    max-width="440"
    @update:model-value="(v: boolean) => !v && answer(false)"
  >
    <v-card>
      <v-card-title>{{ state.title }}</v-card-title>
      <v-card-text
        v-if="state.text"
        class="text-pre-wrap"
      >
        {{ state.text }}
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn
          variant="text"
          @click="answer(false)"
        >
          キャンセル
        </v-btn>
        <v-btn
          variant="flat"
          :color="state.color ?? 'primary'"
          autofocus
          @click="answer(true)"
        >
          {{ state.confirmText ?? 'OK' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
