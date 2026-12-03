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
const problemId = computed(() => parseInt(route.params.problemId as string))
const manageProblemsRepo = manageProblemsApi()
const { data: problem, refresh } = await useAsyncData(
  () => `manage:problem:${problemId.value}`,
  () => manageProblemsRepo.get(problemId.value)
)

useHead(() => ({
  title: `[${problemId.value}] 問題の編集`
}))

const tabs = ['overview', 'testcases', 'judge', 'editorial', 'preview']
const tabNames = ['問題概要', 'テストケース', 'ジャッジ', '解説', '表示確認']
const components = [
  EditCard,
  EditTestcasesCard,
  EditJudgeCard,
  EditEditorialCard,
  CheckProblemCard
]
const selected = ref(tabs[0])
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
      編集中: [{{ problemId }}] {{ problem.name }}
    </h3>
    <v-card
      class="mt-2"
      :class="{ 'editorial-tab': selected === 'editorial' }"
    >
      <v-tabs
        v-model="selected"
        align-tabs="center"
        color="secondary"
      >
        <v-tab
          v-for="(tab, i) in tabs"
          :key="tab"
          :value="tab"
        >
          {{ tabNames[i] }}
        </v-tab>
      </v-tabs>
      <v-window
        v-model="selected"
        :continuous="false"
      >
        <v-window-item
          v-for="(tab, i) in tabs"
          :key="i"
          :value="tab"
          eager
        >
          <component
            :is="components[i]"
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
