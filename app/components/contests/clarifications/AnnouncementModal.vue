<script setup lang="ts">
import type { Task } from '~/types/task'
import { MAX_ANNOUNCEMENT_CHARS } from '~/constants/limits'

const props = defineProps<{
  value: boolean
  tasks: Task[] | null
}>()

const emit = defineEmits<{
  close: []
  submit: [problem: string | null, content: string]
}>()

const problem = ref<string | null>(null)
const content = ref('')

function reset() {
  problem.value = null
  content.value = ''
}

function cancel() {
  emit('close')
  reset()
}

function post() {
  emit('submit', problem.value, content.value)
  reset()
}

const items = computed(() =>
  props.tasks?.map((task) => ({
    title: `${task.position} - ${task.name}`,
    value: task.slug
  }))
)
</script>

<template>
  <v-dialog
    :model-value="value"
    persistent
    max-width="640"
  >
    <v-card>
      <v-card-title>お知らせを投稿する</v-card-title>
      <v-card-text>
        <v-select
          v-model="problem"
          class="mb-2"
          label="問題"
          :items="items"
          hint="コンテスト全体のお知らせは空欄にしてください。問題を選ぶと、その問題のページにも表示されます"
          persistent-hint
          clearable
          no-data-text="問題は存在しません"
        />
        <v-textarea
          v-model="content"
          rows="4"
          label="お知らせ"
          :counter="MAX_ANNOUNCEMENT_CHARS"
          :maxlength="MAX_ANNOUNCEMENT_CHARS"
        />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn
          variant="text"
          color="red"
          @click="cancel"
        >
          キャンセル
        </v-btn>
        <v-btn
          variant="text"
          color="primary"
          :disabled="!content.trim()"
          @click="post"
        >
          投稿する
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
