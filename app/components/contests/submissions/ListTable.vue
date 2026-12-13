<script setup lang="ts">
import type { Task } from '~/types/task'
import type { FilterOptions, SubmissionResponse } from '~/utils/apis'
import type { DataTableHeader, SortItem } from '~/types/datatable'
import { JUDGE_STATUSES } from '~/constants/judgeStatuses'

const emits = defineEmits<{
  'refresh': [load: boolean]
  'interval': []
  'rejudge': [value: number[]]
  'update:page': [value: number]
  'update:count': [value: number]
  'update:sortBy': [value: SortItem[]]
  'update:filter': [value: FilterOptions]
}>()

const props = defineProps<{
  interval: number
  tasks?: Task[]
  writtenTasks?: unknown[]
  submissions: SubmissionResponse
  page: number
  count: number
  sortBy: SortItem[]
  filter: FilterOptions
  contestSlug: string
  hideUserFilter?: boolean
  loading: boolean
}>()

const selectedIds = reactive(new Set<number>())
const canRejudge = computed(() => Boolean(props.writtenTasks?.length))
const selectionLimitReached = computed(() => !canRejudge.value && selectedIds.size >= 2)
const compareTo = computed(() => {
  if (selectedIds.size !== 2) return
  const [a, b] = selectedIds
  return {
    path: `/contests/${props.contestSlug}/submissions/compare`,
    query: { a, b }
  }
})

watch(() => props.contestSlug, () => selectedIds.clear())
watch(canRejudge, (allowed) => {
  if (allowed) return
  for (const id of [...selectedIds].slice(2)) selectedIds.delete(id)
})

const loadingInner = ref(false)

useIntervalFn(
  async () => {
    await reload()
  },
  () => props.interval
)

const headers: DataTableHeader[] = [
  { title: '', key: 'selection', sortable: false },
  { title: '日時', key: 'date' },
  { title: 'ユーザ', key: 'user' },
  { title: '問題', key: 'task' },
  { title: '言語', key: 'lang' },
  { title: '得点', key: 'score', align: 'end' },
  { title: '結果', key: 'status', align: 'center' },
  { title: '実行時間', key: 'executionTime', align: 'end' },
  { title: 'メモリ', key: 'executionMemory', align: 'end' },
  { title: '', key: 'action', sortable: false }
]

const { findLanguage, languageGroups } = useLanguages()

const getLanguageName = (lang: string) => {
  const name = findLanguage(lang)?.name
  if (!name) return lang
  return /^(.+?)(?: \(.+?\))?$/.exec(name)![1]
}

const submissionsData = computed(() =>
  props.submissions.data.map((item) => ({
    id: item.id,
    taskSlug: item.task.slug,
    date: formatDate(item.timestamp),
    user: item.user.name,
    task: `${item.task.position}: ${item.task.name}`,
    lang: getLanguageName(item.lang),
    score: item.point,
    status: item.status,
    executionTime: item.executionTime,
    executionMemory: item.executionMemory,
    judgeStatus: item.judgeStatus,
    debug: item.debug,
    tleKnockout: item.tleKnockout
  }))
)

const taskItems = computed(() => {
  return (
    props.tasks?.map((task) => ({
      value: task.slug,
      title: `${task.position} - ${task.name}`
    })) || []
  )
})

const userItems = computed(() => {
  return Array.from(
    new Set(
      props.submissions?.data.map((submission) => submission.user.name) || []
    )
  )
})

async function reload() {
  emits('refresh', false)
}

function setSelected(id: number, value: boolean | null) {
  if (!value) selectedIds.delete(id)
  else if (!selectionLimitReached.value) selectedIds.add(id)
}

function rejudge() {
  if (!canRejudge.value || !selectedIds.size) return
  emits('rejudge', Array.from(selectedIds))
  selectedIds.clear()
}

const filterTask = computed({
  get: () => props.filter.task,
  set: (value) => emits('update:filter', { ...props.filter, task: value })
})
const filterUser = ref<string | null>(props.filter.user)
watch(() => props.filter.user, (user) => {
  filterUser.value = user
})
watchDebounced(filterUser, (user) => {
  if ((user ?? '') !== props.filter.user) {
    emits('update:filter', { ...props.filter, user: user ?? '' })
  }
}, { debounce: 350 })
const filterStatus = computed({
  get: () => props.filter.status,
  set: (value) => emits('update:filter', { ...props.filter, status: value })
})
const filterLang = computed({
  get: () => props.filter.lang,
  set: (value) => emits('update:filter', { ...props.filter, lang: value })
})
</script>

<template>
  <v-row>
    <v-col
      cols="12"
      sm="6"
      md="4"
    >
      <v-select
        v-model="filterTask"
        label="問題名"
        :items="taskItems"
        clearable
        multiple
      />
    </v-col>
    <v-col
      v-if="!hideUserFilter"
      cols="12"
      sm="6"
      md="3"
    >
      <v-combobox
        v-model="filterUser"
        label="ユーザ名"
        :items="userItems"
        clearable
      />
    </v-col>
    <v-col
      cols="12"
      sm="6"
      md="2"
    >
      <v-select
        v-model="filterStatus"
        label="結果"
        :items="JUDGE_STATUSES as string[]"
        clearable
        multiple
      />
    </v-col>
    <v-col
      cols="12"
      sm="6"
      md="3"
    >
      <v-select
        v-model="filterLang"
        label="言語"
        :items="languageGroups"
        item-title="name"
        item-value="key"
        clearable
        multiple
      />
    </v-col>
  </v-row>
  <p class="mb-2 text-body-small">
    提出を2件選択するとソースコードを比較できます（{{ selectedIds.size }} 件選択中）。
  </p>
  <v-data-table-server
    :items-per-page="count"
    :headers="headers"
    :items="submissionsData"
    :items-length="submissions.meta.pagination.count"
    :items-per-page-options="[10, 20, 50, 100, 200]"
    :loading="loading || loadingInner"
    :page="page"
    :sort-by="sortBy"
    show-current-page
    mobile-breakpoint="md"
    density="compact"
    @update:sort-by="(s) => emits('update:sortBy', s)"
    @update:items-per-page="(cnt) => emits('update:count', cnt)"
    @update:page="(p) => emits('update:page', p)"
  >
    <template #item.task="{ item, index }">
      <NuxtLink
        class="text-decoration-none font-weight-medium"
        :to="`/contests/${contestSlug}/tasks/${submissionsData[index]!.taskSlug}`"
      >{{ item.task }}</NuxtLink>
    </template>
    <template #item.status="{ item, index }">
      <ContestsSubmissionsResultChip
        :status="item.status"
        :judge-status="submissionsData[index]!.judgeStatus"
        dense
      />
      <v-icon
        v-if="submissionsData[index]!.debug"
        class="ml-1"
        size="small"
        color="debug"
      >
        mdi-bug
      </v-icon>
      <v-icon
        v-if="submissionsData[index]!.tleKnockout"
        class="ml-1"
        size="small"
        color="orange"
      >
        mdi-timer-stop
      </v-icon>
    </template>
    <template #item.action="{ index }">
      <v-btn
        density="compact"
        icon="mdi-eye"
        aria-label="提出の詳細を見る"
        variant="text"
        :to="`/contests/${contestSlug}/submissions/${submissionsData[index]!.id}`"
      />
    </template>
    <template #item.executionTime="{ item }">
      {{ item.executionTime == null ? '' : `${item.executionTime} ms` }}
    </template>
    <template #item.executionMemory="{ item }">
      {{ item.executionMemory == null ? '' : `${item.executionMemory} KB` }}
    </template>
    <template #item.selection="{ item }">
      <v-checkbox-btn
        :model-value="selectedIds.has(item.id)"
        :disabled="selectionLimitReached && !selectedIds.has(item.id)"
        :aria-label="`提出 #${item.id} を選択`"
        density="compact"
        @update:model-value="setSelected(item.id, $event)"
      />
    </template>
  </v-data-table-server>
  <div class="d-flex flex-wrap ga-2">
    <v-btn
      v-if="canRejudge && selectedIds.size"
      color="orange-lighten-3"
      @click="rejudge"
    >
      選択した提出 ({{ selectedIds.size }} 件) をリジャッジする
    </v-btn>
    <v-btn
      :disabled="!compareTo"
      color="primary"
      prepend-icon="mdi-compare-horizontal"
      :to="compareTo"
    >
      選択した2件を比較する
    </v-btn>
  </div>
</template>

<style lang="scss" scoped>
.cursor-pointer {
  cursor: pointer;
}
.submits {
  border-collapse: collapse;
  text-align: center;

  table,
  th,
  td {
    border: solid 1px black;
    width: auto;
  }
  th {
    padding: 0 0.3em;
  }
  td {
    padding: 0.3em 0.5em;
  }
  //.date {
  //  max-width: 11em;
  //}
  //$width-map: (
  //  user: 8em,
  //  task: 13em,
  //  lang: 10em,
  //  results: 6em,
  //  points: 5em,
  //  time: 7em,
  //  memory: 7em,
  //  detail: 4em
  //);
  //@each $class, $width in $width-map {
  //  .#{$class} {
  //    width: $width;
  //  }
  //}
  thead {
    background-color: var(--mofe-head-bg);
  }
  tr:nth-child(even) {
    background-color: var(--mofe-stripe-bg);
  }
  tbody td {
    height: 2.4em;
  }
  .cell-result {
    display: flex;
    width: 100%;
    justify-content: center;
  }
}
</style>
