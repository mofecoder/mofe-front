<script setup lang="ts">
const visible = ref(false)
</script>

<template>
  <v-text-field :type="visible ? 'text' : 'password'">
    <template #append-inner>
      <v-btn
        :icon="visible ? 'mdi-eye-off' : 'mdi-eye'"
        :aria-label="visible ? 'パスワードを隠す' : 'パスワードを表示'"
        variant="text"
        density="compact"
        type="button"
        @click="visible = !visible"
      />
    </template>
  </v-text-field>
</template>
