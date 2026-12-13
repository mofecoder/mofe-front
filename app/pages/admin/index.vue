<script setup lang="ts">
import type { RatingUpdateStatus } from '~/types/adminUser'
import { adminApi, manageContestsApi, manageProblemsApi } from '~/utils/apis'

definePageMeta({
  middleware: 'admin',
  layout: 'top'
})

useHead({
  title: '管理画面'
})

const adminRepo = adminApi()
const manageContestsRepo = manageContestsApi()
const manageProblemsRepo = manageProblemsApi()
const { data: contests } = await useAsyncData('manage:contests', () =>
  manageContestsRepo.list()
)
const { data: problems } = await useAsyncData('manage:unset-problems', () =>
  manageProblemsRepo.unsetProblems()
)

// レーティング更新の進捗。更新はサーバーで進むので、実行中はポーリングで取り直す
const ratingStatus = ref<RatingUpdateStatus | null>(null)
const requesting = ref(false)
const ratingError = ref<string | null>(null)

let timer: ReturnType<typeof setTimeout> | null = null
function stopPolling() {
  if (timer) clearTimeout(timer)
  timer = null
}
function poll() {
  stopPolling()
  timer = setTimeout(async () => {
    try {
      ratingStatus.value = await adminRepo.ratingUpdateStatus()
      if (ratingStatus.value.running) poll()
    } catch (e) {
      ratingError.value = getErrorMessage(e, '進捗を取得できませんでした。')
    }
  }, 2000)
}
onBeforeUnmount(stopPolling)

async function refreshRatingStatus() {
  try {
    ratingStatus.value = await adminRepo.ratingUpdateStatus()
    if (ratingStatus.value.running) poll()
  } catch (e) {
    ratingError.value = getErrorMessage(e, '進捗を取得できませんでした。')
  }
}
onMounted(refreshRatingStatus)

const updateRating = async () => {
  requesting.value = true
  ratingError.value = null
  try {
    ratingStatus.value = await adminRepo.updateRating()
    poll()
  } catch (e) {
    // 409 は他の人が実行中なので、その進捗を追う
    if (getErrorStatus(e) === 409) {
      await refreshRatingStatus()
    } else {
      ratingError.value = getErrorMessage(e, 'レーティング更新を開始できませんでした。')
    }
  } finally {
    requesting.value = false
  }
}
</script>

<template>
  <v-card :loading="!(contests && problems)">
    <v-container>
      <v-row>
        <v-col>
          <v-btn
            to="/admin/dashboard"
            variant="tonal"
            prepend-icon="mdi-view-dashboard"
            color="primary"
            block
          >
            ダッシュボードへ
          </v-btn>
          <v-btn
            class="mt-2"
            to="/manage/contests"
            variant="tonal"
            prepend-icon="mdi-application-cog"
            color="primary"
            block
          >
            コンテスト管理画面へ
          </v-btn>
          <v-btn
            class="mt-2"
            to="/admin/posts"
            color="primary"
            block
            variant="tonal"
            prepend-icon="mdi-note-edit"
          >
            記事管理画面へ
          </v-btn>
          <v-btn
            class="mt-2"
            to="/admin/users"
            color="primary"
            block
            variant="tonal"
            prepend-icon="mdi-account-cog"
          >
            ユーザ管理画面へ
          </v-btn>
          <v-btn
            color="orange"
            class="mt-4"
            block
            variant="tonal"
            prepend-icon="mdi-autorenew"
            :loading="requesting"
            :disabled="requesting || ratingStatus?.running"
            @click="updateRating"
          >
            レーティング更新
          </v-btn>
          <v-progress
            v-if="ratingStatus?.running"
            class="mt-2"
            color="orange"
            label="レーティング更新中……"
            value-format="[value] / [max] ([percent] %)"
            :max="ratingStatus.total"
            :model-value="ratingStatus.current"
          />
          <p
            v-else-if="ratingStatus?.finishedAt"
            class="mt-2 text-body-medium text-medium-emphasis"
          >
            更新完了 ({{ formatDate(ratingStatus.finishedAt) }}、{{ ratingStatus.total }} 人中 失敗 {{ ratingStatus.failed }} 件)
          </p>
          <v-alert
            v-if="ratingError"
            class="mt-2"
            type="error"
            density="compact"
            :text="ratingError"
          />
        </v-col>
        <v-col>
          <h2>問題（未所属）</h2>
          <p>問題数：{{ problems?.length }}</p>
          <ul v-if="problems && problems.length">
            <li
              v-for="problem in problems"
              :key="problem.id"
            >
              <NuxtLink :to="`/manage/problems/${problem.id}`">
                {{ problem.name }} ({{ problem.difficulty }}) by
                {{ problem.writerUser }}
              </NuxtLink>
            </li>
          </ul>
          <p v-else-if="problems != null">
            該当なし
          </p>
        </v-col>
      </v-row>
    </v-container>
  </v-card>
</template>

<style scoped lang="scss"></style>
