<script setup lang="ts">
import type { SubmissionResult } from '~/types/submissions'

// SKIP: TLE ノックアウトで実行しなかったケース（ジャッジの結果ではない）
type ResultType = SubmissionResult | CodeTestStatus | 'SKIP'

const TOOLTIP_TEXT: Record<ResultType, string> = {
  AC: '正解 (Accepted)',
  OK: '',
  TLE: '実行時間制限超過 (Time Limit Exceeded)',
  WA: '不正解 (Wrong Answer)',
  RE: '実行時エラー (Runtime Error)',
  OLE: '出力制限超過 (Output Limit Exceeded)',
  MLE: 'メモリ制限超過 (Memory Limit Exceeded)',
  QLE: 'クエリ数超過 (Query Limit Exceeded)',
  IE: '内部エラー (Internal Error)',
  CE: 'コンパイルエラー (Compilation Error)',
  WJ: 'ジャッジ待ち (Waiting for Judging)',
  WR: 'リジャッジ待ち (Waiting for Rejudging)',
  CP: 'コンパイル中 (Compiling)',
  WIP: '',
  SKIP: 'スキップ（TLE ノックアウトで実行しなかったケース）'
}

const LONG_TEXT: Record<ResultType, string> = {
  AC: '正解',
  OK: '実行完了',
  TLE: '実行時間制限超過',
  WA: '不正解',
  RE: '実行時エラー',
  OLE: '出力制限超過',
  MLE: 'メモリ制限超過',
  QLE: 'クエリ数超過',
  IE: '内部エラー',
  CE: 'コンパイルエラー',
  WJ: 'ジャッジ待ち',
  WR: 'リジャッジ待ち',
  CP: 'コンパイル中',
  WIP: '実行中',
  SKIP: 'スキップ'
}

const icon = computed(
  () =>
    ({
      AC: 'mdi-check',
      OK: 'mdi-check',
      TLE: 'mdi-timer-sand-full',
      WA: 'mdi-close-thick',
      CE: 'mdi-wrench',
      RE: 'mdi-alert-circle',
      OLE: 'mdi-close-thick',
      MLE: 'mdi-close-thick',
      QLE: 'mdi-close-thick',
      IE: 'mdi-skull',
      WJ: '',
      WR: '',
      CP: '',
      WIP: '',
      SKIP: 'mdi-skip-next'
    })[props.status]
)
const props = withDefaults(defineProps<{
  status: ResultType
  dense?: boolean
  judgeStatus?: { completed: number, all: number } | null
  hideIcon?: boolean
  noMinWidth?: boolean
  longText?: boolean
}>(), {
  judgeStatus: null,
  dense: false,
  hideIcon: false,
  noMinWidth: false,
  longText: false
})

const tooltipText = computed(() => {
  if (props.judgeStatus && props.status === 'WJ') return 'ジャッジ中'
  return TOOLTIP_TEXT[props.status]
})

const text = computed(() => {
  if (props.status === 'SKIP') return LONG_TEXT.SKIP
  if (!props.judgeStatus) {
    return props.status
  }
  return props.status === 'WJ'
    ? `${props.judgeStatus.completed}`
    : `${props.status}`
})
const smallText = computed(() => {
  if (!props.judgeStatus) return null
  return props.status === 'WJ'
    ? `/ ${props.judgeStatus.all}`
    : `${props.judgeStatus.completed}/${props.judgeStatus.all}`
})
</script>

<template>
  <v-tooltip
    location="top"
    text="tooltipText"
    :disabled="longText"
  >
    <template #activator="{ props: p }">
      <div
        :class="[
          `result-${status}`,
          dense && 'chip-dense',
          judgeStatus && 'chip-judging',
          noMinWidth && 'chip-no-min-width',
          longText && 'chip-long-text'
        ]"
        v-bind="p"
      >
        <template v-if="!hideIcon">
          <v-progress-circular
            v-if="judgeStatus"
            :size="dense ? 16 : 24"
            :width="dense ? 4 : 5"
            :model-value="((judgeStatus.completed - 1) / judgeStatus.all) * 100"
            class="mr-1"
            :color="['WJ', 'WR'].includes(status) ? 'cyan' : 'deep-orange'"
          />
          <v-progress-circular
            v-else-if="['WJ', 'WR', 'CP', 'WIP'].includes(status)"
            :size="dense ? 16 : 24"
            :width="2"
            color="blue-grey-darken-2"
            class="mr-1"
            indeterminate
          />
          <v-icon
            v-else
            class="mr-1 icon"
            size="small"
          >
            {{ icon }}
          </v-icon>
        </template>
        {{ longText ? LONG_TEXT[status] : text }}
        <span
          v-if="smallText"
          class="chip-subtext"
        >{{ smallText }}</span>
      </div>
    </template>
    <span v-text="tooltipText" />
  </v-tooltip>
</template>

<style scoped lang="scss">
$color-ac: #12971e;
$color-wa: #df8d00;
$color-wj: #5b5b5b;
$color-ie: #d13232;
$color-ce: #a544ff;
$color-skip: #9e9e9e;
[class^='result'] {
  display: inline-block;
  border-radius: 4px;
  box-sizing: content-box;
  height: 1.5em;
  min-width: 65px;
  width: auto;
  text-align: center;
  padding: 0.2em 10px;
  cursor: default;
  > .icon {
    margin-top: -2px;
  }
  &:not(.chip-long-text) {
    font-weight: bold;
  }
}
.chip-dense {
  font-size: 90%;
}
.chip-subtext {
  padding-left: 0.1em;
  font-size: 0.9em;
}
.chip-no-min-width {
  min-width: unset;
}

.result-AC,
.result-OK {
  border-color: $color-ac;
  color: $color-ac;
}
.result-TLE,
.result-MLE,
.result-WA,
.result-RE,
.result-OLE,
.result-QLE {
  border-color: $color-wa;
  color: $color-wa;
}
.result-IE {
  background-color: $color-ie;
  color: white;
}
.result-CE {
  border-color: $color-ce;
  color: $color-ce;
}
.result-WJ,
.result-WR,
.result-IC,
.result-CP {
  border-color: $color-wj;
  color: $color-wj;
}
.result-SKIP {
  border-color: $color-skip;
  color: $color-skip;
}
</style>
