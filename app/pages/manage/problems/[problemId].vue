<script setup lang="ts">
import EditCard from '~/components/manage/problems/EditCard.vue'
import EditTestcasesCard from '~/components/manage/problems/EditTestcasesCard.vue'
import EditJudgeCard from '~/components/manage/problems/EditJudgeCard.vue'
import EditEditorialCard from '~/components/manage/problems/EditEditorialCard.vue'
import CheckProblemCard from '~/components/manage/problems/CheckProblemCard.vue'
import { manageProblemsApi } from '~/utils/apis'

definePageMeta({
  middleware: 'authenticated',
  validate: (route) => {
    if (typeof route.params.problemId !== 'string') return false
    return /^[1-9]\d*$/.test(route.params.problemId)
  },
  layout: 'default'
})

const route = useRoute()
const router = useRouter()
const problemId = computed(() => parseInt(route.params.problemId as string))
const manageProblemsRepo = manageProblemsApi()
const { data: problem, refresh } = await useAsyncData(
  () => `manage:problem:${problemId.value}`,
  () => manageProblemsRepo.get(problemId.value)
)

const readOnly = computed(() => problem.value?.canEdit === false)

useHead(() => ({
  title: `[${problemId.value}] 問題の${readOnly.value ? '閲覧' : '編集'}`
}))

const editTabs = [
  { value: 'overview', title: '問題概要', component: EditCard },
  { value: 'testcases', title: 'テストケース', component: EditTestcasesCard },
  { value: 'judge', title: 'ジャッジ', component: EditJudgeCard },
  { value: 'editorial', title: '解説', component: EditEditorialCard }
]
const previewTab = { value: 'preview', title: '表示確認', component: CheckProblemCard }
const tabs = computed(() => readOnly.value ? [previewTab] : [...editTabs, previewTab])
const selected = computed({
  get: () => tabs.value.find((tab) => tab.value === route.query.tab)?.value ??
    (readOnly.value ? 'preview' : 'overview'),
  set: (tab) => {
    void router.replace({ query: { ...route.query, tab } })
  }
})
</script>

<template>
  <v-container>
    <div class="mb-3 d-flex justify-space-between">
      <v-btn
        to="/manage/problems"
        variant="tonal"
        color="purple"
        prepend-icon="mdi-arrow-left"
      >
        問題一覧に戻る
      </v-btn>
      <v-btn
        v-if="problem?.contest"
        variant="tonal"
        color="orange"
        :to="`/contests/${problem.contest.slug}/tasks/${problem.slug}`"
        target="_blank"
        prepend-icon="mdi-open-in-new"
      >
        コンテストページで表示
      </v-btn>
    </div>
    <h3 v-if="problem">
      {{ readOnly ? '閲覧中' : '編集中' }}: [{{ problemId }}] {{ problem.name }}
    </h3>
    <v-card
      v-if="problem"
      class="mt-2"
      :class="{ 'editorial-tab': selected === 'editorial' }"
    >
      <v-tabs
        v-model="selected"
        align-tabs="center"
        color="secondary"
      >
        <v-tab
          v-for="tab in tabs"
          :key="tab.value"
          :value="tab.value"
        >
          {{ tab.title }}
        </v-tab>
      </v-tabs>
      <v-window
        v-model="selected"
        :continuous="false"
      >
        <v-window-item
          v-for="tab in tabs"
          :key="tab.value"
          :value="tab.value"
          eager
        >
          <component
            :is="tab.component"
            :problem-id="problemId"
            @update="refresh"
          />
        </v-window-item>
      </v-window>
    </v-card>
  </v-container>
</template>

<style scoped lang="scss">
@media (min-width: 960px) {
  .editorial-tab,
  .editorial-tab :deep(.v-window) {
    /* プレビューをページのスクロールに追従させる。 */
    overflow: clip;
  }
}
</style>
