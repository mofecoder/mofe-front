<script setup lang="ts">
// ログインしていないときのテーマ切り替え (ログイン中はユーザーメニューの中にある)
const { mode, setMode } = useThemeMode()
</script>

<template>
  <v-menu>
    <template #activator="{ props }">
      <v-btn
        variant="text"
        icon="mdi-theme-light-dark"
        aria-label="テーマの切り替え"
        v-bind="props"
      />
    </template>
    <v-sheet rounded>
      <v-list
        density="compact"
        slim
        nav
      >
        <v-list-subheader>テーマ</v-list-subheader>
        <v-list-item
          v-for="m in THEME_MODES"
          :key="m.value"
          :prepend-icon="m.icon"
          :title="m.title"
          :active="mode === m.value"
          @click="setMode(m.value)"
        />
      </v-list>
    </v-sheet>
  </v-menu>
</template>
