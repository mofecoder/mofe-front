<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { contestsApi } from '~/utils/apis'

const toast = useToast()

definePageMeta({
  layout: 'contest',
  validate({ params }) {
    return typeof params.id === 'string' && /^[1-9]\d*$/.test(params.id)
  }
})

const route = useRoute()
const id = computed(() => parseInt(route.params.id as string))

const { contest, contestName } = useContest()

useHead(() => ({
  title: `提出 #${id.value} - ${contest.value?.name}`,
  titleTemplate: null
}))

const contestsRepo = contestsApi()
const {
  data: submission,
  error,
  status,
  refresh
} = await useAsyncData(
  () => `submission:${contestName.value}:${id.value}`,
  () => contestsRepo.submission({ slug: contestName.value!, id: id.value })
)
const errorMessage = ref('')
const source = ref('')

const isWaitingJudge = computed(
  () =>
    submission.value != null &&
    (['WJ', 'WR', 'CP'].includes(submission.value.status) ||
      submission.value.judgeStatus != null)
)

const { pause, resume } = useIntervalFn(async () => await refresh(), 2000)

watch(
  isWaitingJudge,
  () => {
    if (isWaitingJudge.value) resume()
    else pause()
  },
  { immediate: true }
)

if (error.value) {
  errorMessage.value = getErrorMessage(error.value, '')
} else {
  source.value = submission.value!.source
}

const { findLanguage } = useLanguages()
const language = computed(() => {
  if (!submission.value) return undefined
  return findLanguage(submission.value.lang)
})

// コンパイルエラーをエディタの該当行に出す
const diagnostics = computed(() =>
  parseCompileDiagnostics(submission.value?.compileError)
)

const autoHeight = ref(false)
const showCopiedMessage = ref(false)
const copySource = async () => {
  try {
    await copy(source.value)
  } catch {
    toast.error('コピーできませんでした。')
    return
  }
  if (import.meta.client) {
    showCopiedMessage.value = true
    useTimeoutFn(() => {
      showCopiedMessage.value = false
    }, 2000)
  }
}

const showResults = computed(() => submission.value?.testcaseResults?.length)
const showSets = computed(() => submission.value?.testcaseSets != null)

const display = useDisplay()

const togglePublished = async () => {
  try {
    await contestsRepo.togglePublished({
      slug: contestName.value!,
      id: id.value
    })
  } catch {
    toast.error('公開状態の切り替えに失敗しました')
    return
  }
  await refresh()
}
</script>

<template>
  <v-card
    v-if="contest && !errorMessage"
    :loading="status === 'pending'"
  >
    <v-card-title v-if="submission">
      提出 #{{ submission.id }}
    </v-card-title>
    <v-card-text>
      <v-container v-if="submission">
        <v-alert
          v-if="submission.permission && !submission.public"
          variant="tonal"
          type="warning"
          title="この提出は非公開設定です。"
          class="mb-4"
        >
          非公開設定にすると、「コンテスト管理者」と「該当問題の
          writer」以外は「すべての提出」に表示されなくなります。<br>
          提出したユーザは非公開設定の影響を受けません。tester
          は直接リンクから閲覧可能です。
        </v-alert>
        <v-row>
          <v-col
            cols="12"
            sm="4"
          >
            <v-switch
              v-model="autoHeight"
              color="amber-darken-3"
              density="compact"
              label="高さを自動調節"
              hide-details
            />
          </v-col>
          <v-spacer />
          <v-col
            cols="12"
            sm="4"
            md="3"
            lg="3"
          >
            <v-btn
              block
              variant="tonal"
              prepend-icon="mdi-compare-horizontal"
              :to="`/contests/${contestName}/submissions/compare?a=${submission.id}`"
            >
              他の提出と比較する
            </v-btn>
          </v-col>
          <v-col
            v-if="submission.permission"
            cols="12"
            sm="4"
            md="3"
            lg="3"
          >
            <v-btn
              block
              variant="tonal"
              color="red"
              @click="togglePublished"
            >
              提出を{{ submission.public ? '非公開' : '公開' }}にする
            </v-btn>
          </v-col>
          <v-col
            cols="12"
            sm="4"
            md="4"
            lg="3"
          >
            <v-btn
              variant="outlined"
              :disabled="showCopiedMessage"
              block
              :prepend-icon="
                showCopiedMessage ? 'mdi-check' : 'mdi-content-copy'
              "
              @click="copySource"
            >
              {{
                showCopiedMessage
                  ? 'コピーしました!'
                  : display.mdAndUp.value
                    ? 'ソースコードをコピー'
                    : 'コピー'
              }}
            </v-btn>
          </v-col>
        </v-row>
        <v-row>
          <v-col cols="12">
            <div v-show="submission">
              <CodeEditor
                :model-value="source"
                :language="language"
                :auto-height="autoHeight"
                :diagnostics="diagnostics"
                read-only
              />
            </div>
          </v-col>
        </v-row>
        <v-row>
          <v-col
            cols="12"
            :lg="showSets && !showResults ? 5 : 12"
          >
            <v-table density="comfortable">
              <tbody>
                <tr>
                  <th>提出日時</th>
                  <td v-text="formatDate(submission.timestamp)" />
                </tr>
                <tr>
                  <th>問題</th>
                  <td>
                    <NuxtLink
                      :to="`/contests/${contest.slug}/tasks/${submission.task.slug}`"
                    >
                      {{ submission.task.position }}: {{ submission.task.name }}
                    </NuxtLink>
                  </td>
                </tr>
                <tr>
                  <th>ユーザ</th>
                  <td v-text="submission.user.name" />
                </tr>
                <tr>
                  <th>言語</th>
                  <td v-text="language?.name ?? submission.lang" />
                </tr>
                <tr>
                  <th>得点</th>
                  <td v-text="submission.point" />
                </tr>
                <tr>
                  <th>結果</th>
                  <td>
                    <ContestsSubmissionsResultChip
                      :status="submission.status"
                      :judge-status="submission.judgeStatus"
                    />
                  </td>
                </tr>
                <tr v-if="submission.debug || submission.tleKnockout">
                  <th>種類</th>
                  <td class="d-flex ga-3 my-auto align-center">
                    <v-chip
                      v-if="submission.debug"
                      size="small"
                      color="deep-purple"
                      variant="tonal"
                      prepend-icon="mdi-bug"
                      label
                    >
                      デバッグ提出
                    </v-chip>
                    <v-chip
                      v-if="submission.tleKnockout"
                      size="small"
                      color="orange"
                      variant="tonal"
                      prepend-icon="mdi-timer-stop"
                      label
                    >
                      TLE ノックアウト
                    </v-chip>
                  </td>
                </tr>
                <tr v-if="submission.executionTime != null">
                  <th>実行時間</th>
                  <td>{{ submission.executionTime }} ms</td>
                </tr>
                <tr v-if="submission.executionMemory != null">
                  <th>メモリ</th>
                  <td>{{ submission.executionMemory || '---' }} KB</td>
                </tr>
              </tbody>
            </v-table>
          </v-col>
          <v-col
            v-if="showSets"
            cols="12"
            lg="5"
          >
            <h4>セットごとの結果</h4>
            <ContestsSubmissionsTestcaseSetsTable
              :results="submission.testcaseSets"
            />
          </v-col>
          <v-col
            v-if="showResults"
            cols="12"
            lg="7"
          >
            <h4>ジャッジ結果</h4>
            <ContestsSubmissionsTestcaseResultsTable
              :testcase-results="submission.testcaseResults"
              :sample-count="submission.sampleCount"
              :skipped-testcases="submission.skippedTestcases ?? []"
              :contest-slug="contestName!"
              :submission-id="submission.id"
            />
          </v-col>
          <v-col
            v-if="submission.compileError"
            cols="12"
            xl="8"
          >
            <h3>コンパイルエラー</h3>
            <pre
              class="compile-error"
            ><code v-text="submission.compileError" /></pre>
          </v-col>
        </v-row>
      </v-container>
    </v-card-text>
  </v-card>
  <v-alert
    v-else
    type="error"
  >
    {{ errorMessage }}
  </v-alert>
</template>

<style scoped lang="scss">
@use '@/styles/variables';

.compile-error code {
  @include variables.block-code();

  font-size: 0.8em;
  line-height: 1.4;
}
</style>
