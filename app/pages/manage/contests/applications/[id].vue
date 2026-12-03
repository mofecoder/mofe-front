<script setup lang="ts">
import { contestApplicationsApi } from '~/utils/apis'
import { APPLICATION_STATUSES } from '~/constants/contestApplication'
import { useUserStore } from '~/store/user'
import { formatDate } from '~/utils/formatting'

definePageMeta({
  middleware: 'authenticated',
  layout: 'top',
  validate: ({ params }) => /^[1-9]\d*$/.test(String(params.id))
})

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { confirm } = useConfirm()
const repo = contestApplicationsApi()
const isAdmin = computed(() => useUserStore().isAdmin)

const id = computed(() => Number(route.params.id))
const { data: application, error, refresh } = await useAsyncData(
  () => `manage:contest-application:${id.value}`,
  () => repo.get(id.value)
)

useHead(() => ({ title: `申請: ${application.value?.name ?? ''}` }))

const comment = ref('')
const loading = ref(false)

async function run(action: () => Promise<unknown>, success: string, failure: string) {
  loading.value = true
  try {
    await action()
    toast.success(success)
    await refresh()
  } catch (e) {
    toast.error(getErrorMessage(e, failure))
  } finally {
    loading.value = false
  }
}

async function approve() {
  const ok = await confirm({
    title: 'この申請を承認しますか？',
    text: 'コンテストが作られ、申請者がコンテスト管理者 (と writer) になります。',
    confirmText: '承認する'
  })
  if (ok) await run(() => repo.approve(id.value, comment.value), '承認しました。', '承認できませんでした。')
}

async function reject() {
  const ok = await confirm({
    title: 'この申請を見送りますか？',
    text: 'コメントが申請者にメールで伝わります。',
    color: 'error',
    confirmText: '見送る'
  })
  if (ok) await run(() => repo.reject(id.value, comment.value), '見送りました。', '見送りにできませんでした。')
}

async function withdraw() {
  const ok = await confirm({
    title: '申請を取り下げますか？',
    text: '取り下げた申請は元に戻せません。',
    color: 'error',
    confirmText: '取り下げる'
  })
  if (!ok) return
  try {
    await repo.withdraw(id.value)
    await router.replace('/manage/contests/applications')
  } catch (e) {
    toast.error(getErrorMessage(e, '取り下げできませんでした。'))
  }
}
</script>

<template>
  <v-container>
    <v-btn
      to="/manage/contests/applications"
      variant="tonal"
      color="purple"
      prepend-icon="mdi-arrow-left"
      class="mb-3"
    >
      申請の一覧に戻る
    </v-btn>
    <v-alert
      v-if="error"
      type="error"
      :text="getErrorMessage(error, '申請を読み込めませんでした。')"
    />
    <v-card
      v-else-if="application"
      :loading="loading"
    >
      <v-card-title class="d-flex align-center">
        {{ application.name }}
        <v-chip
          class="ml-3"
          :color="APPLICATION_STATUSES[application.status].color"
          :prepend-icon="APPLICATION_STATUSES[application.status].icon"
          size="small"
        >
          {{ APPLICATION_STATUSES[application.status].title }}
        </v-chip>
      </v-card-title>
      <v-card-text>
        <v-table>
          <tbody>
            <tr>
              <th>申請者</th>
              <td>{{ application.applicant }}</td>
            </tr>
            <tr>
              <th>URL</th>
              <td>/contests/{{ application.slug }}</td>
            </tr>
            <tr>
              <th>開催日時</th>
              <td>{{ formatDate(application.startAt) }} 〜 {{ formatDate(application.endAt) }}</td>
            </tr>
            <tr>
              <th>順位表の形式</th>
              <td>{{ application.standingsMode === 'icpc' ? 'ICPC 形式' : 'AtCoder 形式' }}</td>
            </tr>
            <tr>
              <th>ペナルティ</th>
              <td>{{ application.penaltyTime / 60 }} 分</td>
            </tr>
            <tr>
              <th>共同管理者</th>
              <td>{{ application.admins.join(', ') || 'なし' }}</td>
            </tr>
            <tr>
              <th>説明</th>
              <td class="text-pre-wrap">
                {{ application.description || '-' }}
              </td>
            </tr>
            <tr>
              <th>運営へのメッセージ</th>
              <td class="text-pre-wrap">
                {{ application.message || '-' }}
              </td>
            </tr>
            <tr v-if="application.reviewedAt">
              <th>審査</th>
              <td class="text-pre-wrap">
                {{ formatDate(application.reviewedAt) }}
                <template v-if="application.reviewComment">
                  <br>{{ application.reviewComment }}
                </template>
              </td>
            </tr>
          </tbody>
        </v-table>

        <v-btn
          v-if="application.contestSlug"
          class="mt-4"
          color="primary"
          :to="`/manage/contests/${application.contestSlug}`"
          prepend-icon="mdi-application-cog"
        >
          コンテストの管理画面を開く
        </v-btn>

        <template v-if="application.status === 'pending'">
          <v-textarea
            v-if="isAdmin"
            v-model="comment"
            class="mt-4"
            label="申請者へのコメント (任意)"
            rows="2"
            auto-grow
          />
          <div class="d-flex flex-wrap ga-2 mt-2">
            <template v-if="isAdmin">
              <v-btn
                color="success"
                prepend-icon="mdi-check"
                :disabled="loading"
                @click="approve"
              >
                承認する
              </v-btn>
              <v-btn
                color="error"
                variant="tonal"
                prepend-icon="mdi-close"
                :disabled="loading"
                @click="reject"
              >
                見送る
              </v-btn>
            </template>
            <v-btn
              v-else
              color="error"
              variant="tonal"
              prepend-icon="mdi-undo"
              @click="withdraw"
            >
              申請を取り下げる
            </v-btn>
          </div>
        </template>
      </v-card-text>
    </v-card>
  </v-container>
</template>
