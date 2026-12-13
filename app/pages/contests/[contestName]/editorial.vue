<script setup lang="ts">
import { editorialsApi } from '~/utils/apis'

definePageMeta({
  layout: 'contest'
})

const { contest, contestName } = useContest()
const route = useRoute()
const router = useRouter()

useHead(() => ({
  title: `解説 - ${contest.value?.name}`,
  titleTemplate: null
}))

const editorialsRepo = editorialsApi()
const { data, error } = await useAsyncData(
  () => `editorials:${contestName.value}`,
  () => editorialsRepo.list(contestName.value!)
)

const editorials = computed(() => data.value?.editorials ?? [])
const current = computed(
  () => editorials.value.find((e) => e.slug === route.query.task) ?? editorials.value[0]
)
const selected = computed({
  get: () => current.value?.slug,
  set: (task) => {
    void router.replace({ query: { ...route.query, task } })
  }
})
const problemId = computed(
  () => contest.value?.writtenTasks.find(
    (task) => task.slug === current.value?.slug && task.role !== 'tester'
  )?.id
)
</script>

<template>
  <v-alert
    v-if="error"
    type="error"
  >
    {{ getErrorMessage(error, '解説を読み込めませんでした。') }}
  </v-alert>
  <v-container
    v-else-if="data"
    class="pa-0"
    fluid
  >
    <h2 class="mb-4">
      解説
    </h2>
    <v-btn
      v-if="data.editorialUrl"
      :href="data.editorialUrl"
      target="_blank"
      rel="noopener noreferrer"
      color="primary"
      variant="tonal"
      prepend-icon="mdi-open-in-new"
      class="mb-4"
    >
      コンテスト全体の解説を開く
    </v-btn>
    <v-empty-state
      v-if="editorials.length === 0 && !data.editorialUrl"
      icon="mdi-file-document-outline"
      title="解説はまだありません"
    />
    <template v-if="current">
      <v-tabs
        v-model="selected"
        show-arrows
      >
        <v-tab
          v-for="editorial in editorials"
          :key="editorial.slug"
          :value="editorial.slug"
        >
          {{ editorial.position }}
        </v-tab>
      </v-tabs>
      <v-card class="mt-4">
        <v-card-title class="d-flex align-center flex-wrap ga-2">
          <NuxtLink :to="`/contests/${contestName}/tasks/${current.slug}`">
            {{ current.position }} - {{ current.name }}
          </NuxtLink>
          <v-btn
            v-if="problemId"
            color="action-purple"
            :to="`/manage/problems/${problemId}?tab=editorial`"
            variant="tonal"
            density="comfortable"
            prepend-icon="mdi-note-edit-outline"
          >
            解説の編集画面へ
          </v-btn>
        </v-card-title>
        <v-card-text class="editorial-content">
          <MarkdownContent :markdown="current.editorial" />
        </v-card-text>
      </v-card>
    </template>
  </v-container>
</template>

<style scoped lang="scss">
@use '@/styles/markdown';

.editorial-content {
  @include markdown.markdown();
}
</style>
