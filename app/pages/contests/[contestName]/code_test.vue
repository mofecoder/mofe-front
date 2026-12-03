<script setup lang="ts">
import type { CodeTest } from '~/types/codeTest'
import { PENDING_CODE_TEST_STATUSES } from '~/types/codeTest'
import type { Language } from '~/types/language'
import { codeTestsApi } from '~/utils/apis'
import { sourceSizeError } from '~/constants/limits'
import { useUserStore } from '~/store/user'
import LanguageSelector from '~/components/contests/LanguageSelector.vue'

definePageMeta({
  layout: 'contest'
})

const { contest, contestName } = useContest()
useHead(() => ({
  title: `コードテスト - ${contest.value?.name}`
}))

const userStore = useUserStore()
const codeTestsRepo = codeTestsApi()

const { activeLanguages } = useLanguages()
const languages = computed(() =>
  activeLanguages.value.filter((l) => !l.legacy)
)
const language = ref<Language>()
// 最新のコードテストの言語。一覧にあればそれを選ぶ
const restoredLang = ref<string | null>(null)
function selectRestoredLanguage(list: Language[]) {
  const found = restoredLang.value && list.find((l) => l.key === restoredLang.value)
  if (found) language.value = found
}
onMounted(() => {
  watch(
    languages,
    (list) => {
      if (language.value || list.length === 0) return
      selectRestoredLanguage(list)
      if (!language.value) language.value = list[0]!
    },
    { immediate: true }
  )
})

const source = ref('')
const stdin = ref('')
const running = ref(false)
const error = ref<string | null>(null)
const result = ref<CodeTest | null>(null)

// コンパイルエラーをエディタの該当行に出す。結果のあとに編集しても、マークは位置に追従する
const diagnostics = computed(() =>
  parseCompileDiagnostics(result.value?.compileError)
)

const isPending = (c: CodeTest) => PENDING_CODE_TEST_STATUSES.includes(c.status)

let timer: ReturnType<typeof setTimeout> | null = null
function stopPolling() {
  if (timer) clearTimeout(timer)
  timer = null
}
function poll(id: number) {
  stopPolling()
  timer = setTimeout(async () => {
    try {
      const c = await codeTestsRepo.show(id)
      result.value = c
      if (isPending(c)) {
        poll(id)
      } else {
        running.value = false
      }
    } catch (e) {
      error.value = getErrorMessage(e, '結果を取得できませんでした。')
      running.value = false
    }
  }, 1000)
}
onBeforeUnmount(stopPolling)

// 最新の結果は SSR で読む。key にユーザーを含め、ログイン状態が変わったら読み直す
const { data: latest, status: latestStatus } = await useAsyncData(
  () => `code_test_latest:${contestName.value}:${userStore.user?.id ?? ''}`,
  async () => {
    if (!userStore.user || !contestName.value) return null
    try {
      return (await codeTestsRepo.latest(contestName.value)).codeTest
    } catch {
      return null
    }
  },
  { lazy: true }
)
const latestLoading = computed(() => latestStatus.value === 'pending')

const exitClass = computed(() => {
  if (result.value?.exitCode == null) return 'exit-none'
  else if (result.value.exitCode === 0) return 'exit-success'
  else return 'exit-fail'
})

watch(
  latest,
  (c) => {
    // run() が先に新しい結果を入れていたら、そちらを残す
    if (!c || (result.value && result.value.id >= c.id)) return
    result.value = c
    restoredLang.value = c.lang
    selectRestoredLanguage(languages.value)
    if (!source.value) source.value = c.source ?? ''
    if (!stdin.value) stdin.value = c.standardIn ?? ''
    if (isPending(c)) {
      running.value = true
      if (import.meta.client) poll(c.id)
    }
  },
  { immediate: true }
)

async function run() {
  if (!language.value || !contestName.value) return
  error.value = sourceSizeError(source.value)
  if (error.value) return
  running.value = true
  try {
    const c = await codeTestsRepo.create({
      contestSlug: contestName.value,
      lang: language.value.key,
      source: source.value,
      stdin: stdin.value
    })
    result.value = c
    poll(c.id)
  } catch (e) {
    error.value = getErrorMessage(e, 'コードテストを実行できませんでした。')
    running.value = false
  }
}
</script>

<template>
  <div>
    <v-card :loading="latestLoading">
      <v-card-title>コードテスト</v-card-title>
      <v-card-text>
        <v-alert
          v-if="!userStore.user"
          type="info"
          variant="tonal"
        >
          コードテストを使うにはログインしてください。
        </v-alert>
        <template v-else>
          <v-alert
            v-if="error"
            class="mb-4"
            type="error"
            variant="tonal"
          >
            {{ error }}
          </v-alert>
          <div>
            <LanguageSelector
              v-model="language"
              class="mt-5 mb-3"
              select-label="言語"
              :languages="languages"
            />
          </div>
          <ClientOnly>
            <CodeEditor
              v-model="source"
              :language="language ?? undefined"
              :diagnostics="diagnostics"
            />
          </ClientOnly>
          <v-textarea
            v-model="stdin"
            class="mt-4"
            label="標準入力"
            variant="outlined"
            rows="4"
            :counter="100000"
          />
          <v-btn
            color="primary"
            :disabled="!language || running"
            prepend-icon="mdi-play"
            @click="run"
          >
            実行
          </v-btn>
        </template>
      </v-card-text>
    </v-card>
    <v-card
      v-if="result"
      title="実行結果"
      class="mt-5"
    >
      <v-card-text>
        <v-table
          class="mt-6 mx-auto"
          density="compact"
          style="max-width: 30em"
        >
          <tbody>
            <tr>
              <th class="text-center">
                結果
              </th>
              <td class="text-center">
                <ContestsSubmissionsResultChip
                  :status="result.status"
                  long-text
                />
              </td>
            </tr>
            <tr>
              <th class="text-center">
                実行時間
              </th>
              <td :class="result.executionTime == null ? 'text-center' : 'text-right'">
                {{
                  result.executionTime != null
                    ? `${result.executionTime} ms`
                    : '-'
                }}
              </td>
            </tr>
            <tr>
              <th class="text-center">
                メモリ
              </th>
              <td :class="result.executionMemory == null ? 'text-center' : 'text-right'">
                {{
                  result.executionMemory != null
                    ? `${result.executionMemory} KB`
                    : '-'
                }}
              </td>
            </tr>
            <tr :class="['exit-row', exitClass]">
              <th class="text-center">
                終了コード
              </th>
              <td class="text-center">
                {{ result.exitCode ?? '-' }}
              </td>
            </tr>
          </tbody>
        </v-table>
        <template v-if="result && result.compileError">
          <div class="mt-4 font-weight-bold">
            コンパイルエラー
          </div>
          <pre class="output">{{ result.compileError }}</pre>
        </template>
        <v-textarea
          v-if="result?.standardOut != null"
          class="mt-4"
          label="標準出力"
          variant="outlined"
          :model-value="result.standardOut"
          readonly
          density="compact"
          :hint="result.stdoutSize ? `${result.stdoutSize} bytes` : ''"
          :persistent-hint="result.stdoutSize != null"
        />
        <v-textarea
          v-if="result?.standardError != null"
          class="mt-4 mb-1"
          label="標準エラー出力"
          variant="outlined"
          :model-value="result.standardError"
          readonly
          density="compact"
          :hint="result.stderrSize ? `${result.stderrSize} bytes` : ''"
          :persistent-hint="result.stderrSize != null"
        />
      </v-card-text>
    </v-card>
  </div>
</template>

<style scoped>
.output {
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 30em;
  overflow: auto;
  padding: 0.5em;
  border: 1px solid rgba(128, 128, 128, 0.4);
}

.v-theme--light .exit-row {
  &.exit-success {
    background-color: rgb(230, 255, 235);
  }
  &.exit-fail {
    background-color: rgb(255, 230, 240);
  }
}
.v-theme--dark .exit-row {
  &.exit-success {
    background-color: rgb(20, 70, 35);
  }
  &.exit-fail {
    background-color: rgb(85, 50, 70);
  }
}
</style>
