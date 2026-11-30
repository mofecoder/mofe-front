<script setup lang="ts">
import { contestsApi } from '~/utils/apis'
import type {
  OutputStream,
  TestcaseOutputStream,
  TestcaseResult
} from '~/types/submissions'

const props = defineProps<{
  testcaseResults: TestcaseResult[]
  sampleCount: number | null
  // デバッグ提出の出力を取るのに使う
  contestSlug?: string
  submissionId?: number
  // TLE ノックアウトで実行しなかったケースの名前
  skippedTestcases?: string[]
}>()

const isHidden = computed(() =>
  props.testcaseResults.every((result) => result.testcaseName === null)
)

const isAdmin = props.testcaseResults.some((x) => x.score !== undefined)

// デバッグ提出の出力の列を出すか（見られる人にだけ outputs のキーがある）
const hasOutputs = computed(() =>
  props.testcaseResults.some((x) => x.outputs !== undefined)
)
const columnCount = computed(
  () => 4 + (isAdmin ? 1 : 0) + (hasOutputs.value ? 1 : 0)
)

type Row =
  | { kind: 'result', result: TestcaseResult, index: number } |
  { kind: 'skip', name: string }

// 表の行。名前が見えているときだけ、飛ばしたケースを名前順に混ぜる。
// 結果は backend が名前順に並べているので、その順のまま、間に飛ばしたケースを差し込む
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
  if (!isHidden.value) return props.testcaseResults[index].testcaseName!
  if (index < props.sampleCount!) {
    return 'サンプル'
  } else {
    return `テストケース`
  }
}

const STREAM_LABELS: Record<OutputStream, string> = {
  user_stdout: '提出の標準出力',
  user_stderr: '提出の標準エラー出力',
  checker_stdout: 'checker の標準出力',
  checker_stderr: 'checker の標準エラー出力'
}

// 開いている行（testcase_result の id）。詳細ページは判定中に再取得するので、添字ではなく id で持つ
const opened = reactive(new Set<number>())
// 取ってきた出力（`${id}:${stream}`）。一度取ったら持っておく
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
    alert(getErrorMessage(err, 'ダウンロードできませんでした。'))
  }
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KiB`
  return `${(n / 1024 / 1024).toFixed(1)} MiB`
}

function describe(s: TestcaseOutputStream): string {
  if (s.error != null) return '保存できませんでした'
  if (s.saved == null) return ''
  if (!s.truncated) return formatBytes(s.saved)
  const total = s.size == null ? '' : ` / 全体 ${formatBytes(s.size)}`
  return `先頭 ${formatBytes(s.saved)} まで${total}`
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
          class="text-gray"
        >
          採点
        </th>
        <th>実行時間</th>
        <th>メモリ使用量</th>
        <th v-if="hasOutputs">
          出力
        </th>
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
              <v-btn
                v-if="row.result.outputs"
                variant="tonal"
                size="small"
                density="comfortable"
                @click="toggle(row.result)"
              >
                {{ opened.has(row.result.id) ? '閉じる' : '表示' }}
              </v-btn>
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
                      <span class="output__size">{{ describe(s) }}</span>
                      <v-chip
                        v-if="s.truncated && s.error == null"
                        size="x-small"
                        color="warning"
                        variant="tonal"
                        label
                      >
                        途中まで
                      </v-chip>
                      <v-spacer />
                      <v-btn
                        v-if="canFetch(row.result, s)"
                        size="small"
                        variant="text"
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

  &__size {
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
