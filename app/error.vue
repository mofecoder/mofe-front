<script setup lang="ts">
import type { NuxtError } from '#app'

const themeMode = useThemeMode()
onMounted(themeMode.apply)
watch(themeMode.resolved, themeMode.apply)

const props = defineProps<{
  error: NuxtError
}>()

const notFound = computed(() => props.error.statusCode === 404)
const forbidden = computed(() => props.error.statusCode === 403)

const title = computed(() => {
  if (notFound.value) return 'ページが見つかりません'
  if (forbidden.value) return 'アクセスできません'
  return 'エラーが発生しました'
})
const text = computed(() => {
  if (notFound.value) return 'URL が間違っているか、ページが削除された可能性があります。'
  if (forbidden.value) return 'このページを見る権限がありません。ログインし直すか、権限を確認してください。'
  return '時間をおいてもう一度お試しください。解決しない場合は、運営にお知らせください。'
})

useHead(() => ({ title: title.value }))

const goHome = () => clearError({ redirect: '/' })
</script>

<template>
  <v-app>
    <v-main>
      <v-container class="d-flex justify-center align-center fill-height">
        <v-empty-state
          :headline="String(error.statusCode ?? '')"
          :title="title"
          :text="text"
          :icon="notFound ? 'mdi-map-marker-question-outline' : 'mdi-alert-circle-outline'"
        >
          <template #actions>
            <v-btn
              color="primary"
              prepend-icon="mdi-home"
              @click="goHome"
            >
              トップへ戻る
            </v-btn>
          </template>
        </v-empty-state>
      </v-container>
    </v-main>
  </v-app>
</template>
