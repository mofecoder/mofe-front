<script setup lang="ts">
import type { ProblemType } from '~/components/manage/contests/ProblemCardTable.vue'

defineProps<{
  tasks?: ProblemType[]
  contestSlug: string
  loading?: boolean
}>()
defineEmits<{
  add: []
  edit: [number]
}>()
</script>

<template>
  <v-card :loading="loading">
    <v-card-title>問題一覧</v-card-title>
    <v-card-text>
      <ManageContestsProblemCardTable
        :contest-slug="contestSlug"
        :tasks="tasks"
        show-edit
        @edit="$emit('edit', $event)"
      />
    </v-card-text>
  </v-card>
</template>

<style scoped lang="scss"></style>
