<script setup lang="ts">
import { contestsApi, type FilterOptions } from '~/utils/apis'
import type { SortItem } from '~/types/datatable'

const toast = useToast()
const { confirm } = useConfirm()

definePageMeta({
  layout: 'contest',
  middleware: 'authenticated'
})

const { contest, contestName } = useContest()

useHead(() => ({
  title: `自分の提出 - ${contest.value?.name}`,
  titleTemplate: null
}))

const errorMessage = ref<string | null>(null)

const page = ref(1)
const count = ref(20)
const sortBy = ref<SortItem[]>([])
const filter = ref<FilterOptions>({
  task: [],
  user: '',
  status: [],
  lang: []
})
const loading = ref<boolean>(false)
const timeout = ref(15000)

const contestsRepo = contestsApi()
const query = computed(() => ({
  page: page.value,
  count: count.value,
  sortBy: sortBy.value,
  filter: filter.value
}))
// key に条件を含めて、ページ・ソート・絞り込みが変わったら再取得する
const {
  data: submissions,
  refresh,
  pending: apiLoading
} = await useAsyncData(
  () => `submissions:me:${contestName.value}:${JSON.stringify(query.value)}`,
  () => contestsRepo.mySubmissions(contestName.value!, query.value),
  { lazy: true }
)

watch(
  submissions,
  (newVal) => {
    if (!newVal?.data) return
    timeout.value = newVal.data.some(
      (s) => s.judgeStatus != null || ['WJ', 'WR', 'CP'].includes(s.status)
    )
      ? 2000
      : 15000
  },
  { immediate: true }
)

async function rejudge(submissionIds: number[]) {
  const ok = await confirm({
    title: `${submissionIds.length} 件の提出をリジャッジしますか？`,
    text: '選択した提出の結果は、いったん待機中に戻ります。',
    color: 'warning',
    confirmText: 'リジャッジ'
  })
  if (!ok) return
  try {
    await contestsRepo.rejudge(contestName.value!, { submissionIds })
  } catch (e) {
    toast.error(getErrorMessage(e, 'リジャッジできませんでした。'))
    return
  }
  await refresh()
}

async function reload(load: boolean) {
  if (load) return
  loading.value = load
  await refresh().then(() => {
    loading.value = false
  })
}
const writtenTaskList = computed(() => contest.value?.writtenTasks ?? [])
</script>

<template>
  <div>
    <template v-if="contest">
      <v-container
        class="pa-0"
        fluid
      >
        <v-card
          v-if="!errorMessage"
          :loading="apiLoading"
        >
          <v-card-title>自分の提出</v-card-title>
          <v-card-text class="submit-card">
            <ContestsSubmissionsListTable
              v-if="submissions"
              v-model:page="page"
              v-model:count="count"
              v-model:sort-by="sortBy"
              v-model:filter="filter"
              hide-user-filter
              :interval="timeout"
              :submissions="submissions"
              :tasks="contest.tasks"
              :written-tasks="writtenTaskList"
              :contest-slug="contestName"
              :loading="loading"
              @rejudge="rejudge"
              @refresh="reload"
            />
          </v-card-text>
        </v-card>
        <v-alert
          v-else
          type="error"
          icon="mdi-alert"
        >
          {{ errorMessage }}
        </v-alert>
      </v-container>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.submit-card {
  //@include card-text-reset();
}
</style>
