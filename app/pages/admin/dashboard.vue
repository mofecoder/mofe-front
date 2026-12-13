<script setup lang="ts">
import { adminDashboardApi } from '~/utils/apis'

definePageMeta({
  middleware: 'admin',
  layout: 'top'
})

useHead({
  title: 'ダッシュボード'
})

const repo = adminDashboardApi()

// 最後に取得できた時刻 (セクションごと)
const updatedAt = reactive<Record<'judge' | 'submissions' | 'codeTests' | 'uploads', Date | null>>({
  judge: null,
  submissions: null,
  codeTests: null,
  uploads: null
})

function track<T>(key: keyof typeof updatedAt, fetcher: () => Promise<T>) {
  return async () => {
    const result = await fetcher()
    updatedAt[key] = new Date()
    return result
  }
}

// 4 つを並行して取り、取れたものから表示する
const hours = ref(24)
const judge = useAsyncData('admin:dashboard:judge', track('judge', () => repo.judge()))
const submissions = useAsyncData(
  () => `admin:dashboard:submissions:${hours.value}`,
  track('submissions', () => repo.submissions({ hours: hours.value }))
)
const codeTests = useAsyncData('admin:dashboard:code-tests', track('codeTests', () => repo.codeTests()))
const uploads = useAsyncData('admin:dashboard:uploads', track('uploads', () => repo.uploads()))

function refreshStats() {
  return Promise.all([submissions.refresh(), codeTests.refresh(), uploads.refresh()])
}
const refreshingAll = ref(false)
async function refreshAll() {
  refreshingAll.value = true
  try {
    await Promise.all([judge.refresh(), refreshStats()])
  } finally {
    refreshingAll.value = false
  }
}

// judge は 10 秒ごと、ほかは 60 秒ごとに取り直す。タブが隠れている間は止める
const judgeTimer = useIntervalFn(() => judge.refresh(), 10_000)
const statsTimer = useIntervalFn(refreshStats, 60_000)
const visibility = useDocumentVisibility()
watch(visibility, (state) => {
  if (state === 'visible') {
    refreshAll()
    judgeTimer.resume()
    statsTimer.resume()
  } else {
    judgeTimer.pause()
    statsTimer.pause()
  }
})

const lastUpdated = computed(() => {
  const times = Object.values(updatedAt).filter((t): t is Date => t != null)
  if (times.length === 0) return null
  return new Date(Math.max(...times.map((t) => t.getTime())))
})
</script>

<template>
  <v-card>
    <v-card-item>
      <v-card-title class="d-flex align-center flex-wrap ga-2">
        <v-icon icon="mdi-view-dashboard" />
        ダッシュボード
        <v-spacer />
        <span
          v-if="lastUpdated"
          class="text-body-medium text-medium-emphasis"
        >
          最終更新 {{ formatDate(lastUpdated) }}
        </span>
        <v-btn
          variant="tonal"
          color="primary"
          prepend-icon="mdi-refresh"
          :loading="refreshingAll"
          @click="refreshAll"
        >
          更新
        </v-btn>
      </v-card-title>
    </v-card-item>

    <v-card-text>
      <v-alert
        v-if="judge.error.value"
        type="error"
        density="compact"
        class="mb-2"
        :text="getErrorMessage(judge.error.value, 'ジャッジの状況を取得できませんでした。')"
      />
      <AdminDashboardJudgeSection
        v-if="judge.data.value"
        :data="judge.data.value"
      />
      <v-progress-linear
        v-else-if="judge.status.value === 'pending'"
        indeterminate
      />

      <v-divider class="my-6" />

      <v-alert
        v-if="submissions.error.value"
        type="error"
        density="compact"
        class="mb-2"
        :text="getErrorMessage(submissions.error.value, '提出の統計を取得できませんでした。')"
      />
      <AdminDashboardSubmissionStatsSection
        v-model:hours="hours"
        :data="submissions.data.value"
        :loading="submissions.status.value === 'pending'"
      />

      <v-divider class="my-6" />

      <v-alert
        v-if="codeTests.error.value"
        type="error"
        density="compact"
        class="mb-2"
        :text="getErrorMessage(codeTests.error.value, 'コードテストの統計を取得できませんでした。')"
      />
      <AdminDashboardCodeTestSection
        v-if="codeTests.data.value"
        :data="codeTests.data.value"
      />
      <v-progress-linear
        v-else-if="codeTests.status.value === 'pending'"
        indeterminate
      />

      <v-divider class="my-6" />

      <v-alert
        v-if="uploads.error.value"
        type="error"
        density="compact"
        class="mb-2"
        :text="getErrorMessage(uploads.error.value, '画像アップロードの統計を取得できませんでした。')"
      />
      <AdminDashboardUploadSection
        v-if="uploads.data.value"
        :data="uploads.data.value"
      />
      <v-progress-linear
        v-else-if="uploads.status.value === 'pending'"
        indeterminate
      />
    </v-card-text>
  </v-card>
</template>
