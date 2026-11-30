<script setup lang="ts">
import type { CodeTest } from '~/types/codeTest'
import { PENDING_CODE_TEST_STATUSES } from '~/types/codeTest'
import type { Language } from '~/types/language'
import { codeTestsApi } from '~/utils/apis'
import { useUserStore } from '~/store/user'

definePageMeta({
  layout: 'contest'
})

const { contest, contestName } = useContest()
useHead(() => ({
  title: `コードテスト - ${contest.value?.name}`
}))

const userStore = useUserStore()
const codeTestsRepo = codeTestsApi()

// コードテストは新しいジャッジの言語だけ（旧ジャッジの項目は除く）
const { activeLanguages } = useLanguages()
const languages = computed(() =>
  activeLanguages.value.filter((l) => !l.legacy)
)
const language = ref<Language | null>(null)
// SSR と食い違わないよう、言語はクライアントで選ぶ（SubmitForm と同じ）
onMounted(() => {
  watch(
    languages,
    (list) => {
      if (!language.value && list.length > 0) language.value = list[0]!
    },
    { immediate: true }
  )
})

const source = ref('')
const stdin = ref('')
const running = ref(false)
const error = ref<string | null>(null)
const result = ref<CodeTest | null>(null)

const isPending = (c: CodeTest) => PENDING_CODE_TEST_STATUSES.includes(c.status)

// 結果が出るまで 1 秒おきに取りにいく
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

async function run() {
  if (!language.value || !contestName.value) return
  error.value = null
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
  <v-card flat density="comfortable">
    <v-card-title>コードテスト</v-card-title>
    <v-card-text>
      <v-alert v-if="!userStore.user" type="info" variant="tonal">
        コードテストを使うにはログインしてください。
      </v-alert>
      <template v-else>
        <v-alert v-if="error" class="mb-4" type="error" variant="tonal">
          {{ error }}
        </v-alert>
        <v-select
          v-model="language"
          :items="languages"
          item-title="name"
          return-object
          label="言語"
          variant="outlined"
          density="compact"
          style="max-width: 20em"
        />
        <ClientOnly>
          <CodeEditor v-model="source" :language="language ?? undefined" />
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
          :loading="running"
          :disabled="!language"
          prepend-icon="mdi-play"
          @click="run"
        >
          実行
        </v-btn>

        <v-table v-if="result" class="mt-6" density="compact">
          <tbody>
            <tr>
              <th>結果</th>
              <td>{{ result.status }}</td>
            </tr>
            <tr>
              <th>実行時間</th>
              <td>
                {{
                  result.executionTime != null
                    ? `${result.executionTime} ms`
                    : '-'
                }}
              </td>
            </tr>
            <tr>
              <th>メモリ</th>
              <td>
                {{
                  result.executionMemory != null
                    ? `${result.executionMemory} KB`
                    : '-'
                }}
              </td>
            </tr>
            <tr>
              <th>終了コード</th>
              <td>{{ result.exitCode ?? '-' }}</td>
            </tr>
          </tbody>
        </v-table>
        <template v-if="result && result.compileError">
          <div class="mt-4 font-weight-bold">コンパイルエラー</div>
          <pre class="output">{{ result.compileError }}</pre>
        </template>
        <template v-if="result && result.standardOut != null">
          <div class="mt-4 font-weight-bold">
            標準出力<span v-if="result.stdoutSize != null">
              （{{ result.stdoutSize }} バイト）</span
            >
          </div>
          <pre class="output">{{ result.standardOut }}</pre>
        </template>
        <template v-if="result && result.standardError != null">
          <div class="mt-4 font-weight-bold">
            標準エラー出力<span v-if="result.stderrSize != null">
              （{{ result.stderrSize }} バイト）</span
            >
          </div>
          <pre class="output">{{ result.standardError }}</pre>
        </template>
      </template>
    </v-card-text>
  </v-card>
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
</style>
