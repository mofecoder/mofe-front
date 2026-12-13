<script setup lang="ts">
import { contestsApi } from '~/utils/apis'
import type {
  OutputStream,
  TestcaseOutputStream,
  TestcaseResult
} from '~/types/submissions'

const toast = useToast()

const props = defineProps<{
  testcaseResults: TestcaseResult[]
  sampleCount: number | null
  contestSlug?: string
  submissionId?: number
  skippedTestcases?: string[]
}>()

const isHidden = computed(() =>
  props.testcaseResults.every((result) => result.testcaseName === null)
)

const isAdmin = props.testcaseResults.some((x) => x.score !== undefined)

const hasOutputs = computed(() =>
  props.testcaseResults.some((x) => x.outputs !== undefined)
)
const columnCount = computed(
  () => 4 + (isAdmin ? 1 : 0) + (hasOutputs.value ? 1 : 0)
)

type Row =
  | { kind: 'result', result: TestcaseResult, index: number } |
  { kind: 'skip', name: string }

const rows = computed<Row[]>(() => {
  const skipped = props.skippedTestcases ?? []
  if (isHidden.value || skipped.length === 0) {
    return props.testcaseResults.map((result, index) => ({
      kind: 'result',
      result,
      index
    }))
  }

  const names = [...skipped].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  const merged: Row[] = []
  let j = 0
  props.testcaseResults.forEach((result, index) => {
    while (j < names.length && names[j]! < result.testcaseName!) {
      merged.push({ kind: 'skip', name: names[j++]! })
    }
    merged.push({ kind: 'result', result, index })
  })
  for (; j < names.length; j++) merged.push({ kind: 'skip', name: names[j]! })
  return merged
})

const getTestcaseName = (index: number): string => {
  if (!isHidden.value) return props.testcaseResults[index]?.testcaseName ?? ''
  if (index < props.sampleCount!) {
    return 'サンプル'
  } else {
    return `テストケース`
  }
}

const STREAM_LABELS: Record<OutputStream, string> = {
  user_stdout: 'user stdout',
  user_stderr: 'user stderr',
  checker_stdout: 'checker stdout',
  checker_stderr: 'checker stderr',
  interactor_stdout: 'interactor tout',
  interactor_stderr: 'interactor stderr'
}
// ラベルだけでは分かりにくいストリームの補足
const STREAM_HINTS: Partial<Record<OutputStream, string>> = {
  interactor_stdout: 'interactor の結果のファイル（out.txt）'
}

const opened = reactive(new Set<number>())
const texts = reactive(new Map<string, string>())
const failures = reactive(new Map<string, string>())
const loading = reactive(new Set<string>())

const contestsRepo = contestsApi()
const key = (id: number, stream: OutputStream) => `${id}:${stream}`
const params = (id: number, stream: OutputStream) => ({
  slug: props.contestSlug!,
  id: props.submissionId!,
  testcaseResultId: id,
  stream
})

const canFetch = (result: TestcaseResult, s: TestcaseOutputStream) =>
  !result.outputs!.expired && s.error == null && s.saved != null

async function fetchOutput(result: TestcaseResult, s: TestcaseOutputStream) {
  const k = key(result.id, s.stream)
  if (texts.has(k) || loading.has(k) || !canFetch(result, s)) return
  loading.add(k)
  failures.delete(k)
  try {
    const text = await contestsRepo.submissionOutput(
      params(result.id, s.stream),
      'text'
    )
    texts.set(k, text)
  } catch (err) {
    failures.set(
      k,
      getErrorStatus(err) === 410
        ? '保存期間（3日）を過ぎました。'
        : getErrorMessage(err, '出力を取得できませんでした。')
    )
  } finally {
    loading.delete(k)
  }
}

function toggle(result: TestcaseResult) {
  if (opened.has(result.id)) {
    opened.delete(result.id)
    return
  }
  opened.add(result.id)
  for (const s of result.outputs?.streams ?? []) fetchOutput(result, s)
}

async function download(result: TestcaseResult, s: TestcaseOutputStream) {
  try {
    const blob = await contestsRepo.submissionOutput(
      params(result.id, s.stream),
      'blob'
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${props.submissionId}_${result.testcaseName ?? result.id}_${s.stream}.txt`
    a.click()
    URL.revokeObjectURL(url)
  } catch (err) {
    toast.error(getErrorMessage(err, 'ダウンロードできませんでした。'))
  }
}

function describe(s: TestcaseOutputStream): string {
  if (s.error != null) return ''
  if (s.saved == null) return ''
  if (!s.truncated) return formatBytes(s.saved)
  const total = s.size == null ? '' : ` / 全体 ${formatBytes(s.size)}`
  return `先頭 ${formatBytes(s.saved)} ${total}`
}
</script>

<template>
  <v-table
    class="table"
    density="compact"
  >
    <thead>
      <tr>
        <th>テストケース名</th>
        <th>結果</th>
        <th
          v-if="isAdmin"
          class="text-medium-emphasis"
        >
          採点
        </th>
        <th>実行時間</th>
        <th>メモリ使用量</th>
        <th v-if="hasOutputs" />
      </tr>
    </thead>
    <tbody>
      <template
        v-for="(row, i) in rows"
        :key="row.kind === 'skip' ? `testcase-skip-${row.name}` : `testcase-result-${row.result.id ?? i}`"
      >
        <tr v-if="row.kind === 'skip'">
          <td v-text="row.name" />
          <td class="row-result">
            <ContestsSubmissionsResultChip
              status="SKIP"
              dense
              no-min-width
            />
          </td>
          <td
            v-if="isAdmin"
            class="row-score"
          />
          <td class="row-time">
            -
          </td>
          <td class="row-memory">
            -
          </td>
          <td
            v-if="hasOutputs"
            class="row-outputs"
          />
        </tr>
        <template v-else>
          <tr>
            <td v-text="getTestcaseName(row.index)" />
            <td class="row-result">
              <ContestsSubmissionsResultChip
                :status="row.result.status"
                dense
                no-min-width
              />
            </td>
            <td
              v-if="isAdmin"
              class="row-score"
            >
              {{ row.result.score }}
            </td>
            <td class="row-time">
              {{ row.result.executionTime }} ms
            </td>
            <td class="row-memory">
              {{ row.result.executionMemory || '---' }} KB
            </td>
            <td
              v-if="hasOutputs"
              class="row-outputs"
            >
              <v-icon-btn
                v-if="row.result.outputs"
                :active="opened.has(row.result.id)"
                variant="flat"
                size="small"
                icon="mdi-eye-off-outline"
                aria-label="出力の表示を切り替え"
                active-icon="mdi-eye-outline"
                @click="toggle(row.result)"
              />
            </td>
          </tr>
          <tr v-if="row.result.outputs && opened.has(row.result.id)">
            <td
              :colspan="columnCount"
              class="outputs"
            >
              <!-- 幅 0・最小幅 100% にして、長い出力で表の幅が広がらないようにする -->
              <div class="outputs__inner">
                <v-alert
                  v-if="row.result.outputs.expired"
                  type="info"
                  variant="tonal"
                  density="compact"
                  class="my-2"
                >
                  保存期間（3日）を過ぎたため、出力は削除されました。
                </v-alert>
                <template v-else>
                  <div
                    v-for="s in row.result.outputs.streams"
                    :key="s.stream"
                    class="output"
                  >
                    <div class="output__head">
                      <strong>{{ STREAM_LABELS[s.stream] }}</strong>
                      <span
                        v-if="STREAM_HINTS[s.stream]"
                        class="output__hint"
                      >{{ STREAM_HINTS[s.stream] }}</span>
                      <span class="output__size">{{ describe(s) }}</span>
                      <v-spacer />
                      <v-btn
                        v-if="canFetch(row.result, s)"
                        size="small"
                        color="secondary"
                        variant="tonal"
                        prepend-icon="mdi-download"
                        @click="download(row.result, s)"
                      >
                        ダウンロード
                      </v-btn>
                    </div>
                    <v-alert
                      v-if="s.error != null"
                      type="warning"
                      variant="tonal"
                      density="compact"
                    >
                      この出力は保存できませんでした。
                    </v-alert>
                    <v-alert
                      v-else-if="failures.has(key(row.result.id, s.stream))"
                      type="error"
                      variant="tonal"
                      density="compact"
                    >
                      {{ failures.get(key(row.result.id, s.stream)) }}
                    </v-alert>
                    <v-progress-linear
                      v-else-if="loading.has(key(row.result.id, s.stream))"
                      indeterminate
                    />
                    <pre
                      v-else-if="texts.has(key(row.result.id, s.stream))"
                      class="output__body"
                    ><code v-text="texts.get(key(row.result.id, s.stream)) || '（空）'" /></pre>
                  </div>
                </template>
              </div>
            </td>
          </tr>
        </template>
      </template>
    </tbody>
  </v-table>
</template>

<style scoped lang="scss">
@use '@/styles/variables';

.table th {
  text-align: center !important;
}
.row-result {
  min-width: 100px;
  text-align: center;
}
.row-memory,
.row-time,
.row-score {
  text-align: end;
}
.row-score {
  font-size: 0.9em;
}
.row-time {
  min-width: 90px;
}
.row-memory {
  min-width: 120px;
}
.row-outputs {
  text-align: center;
}
.outputs {
  padding-top: 0.5rem !important;
  padding-bottom: 0.5rem !important;

  &__inner {
    width: 0;
    min-width: 100%;
  }
}
.output {
  margin-bottom: 0.75rem;

  &__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }

  &__size,
  &__hint {
    font-size: 0.85em;
    opacity: 0.7;
  }

  &__body code {
    @include variables.block-code();

    max-height: 24em;
    font-size: 0.8em;
    line-height: 1.4;
  }
}
</style>
