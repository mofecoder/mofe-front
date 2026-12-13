<script setup lang="ts">
import type {
  ResolverCell,
  ResolverMode,
  ResolverProblem,
  ResolverRow,
  ResolverTarget,
  ResolverVerdict
} from '~/utils/standingsResolver'
import {
  projectionHighlightKey,
  type ProjectionCellHighlight
} from '~/utils/standingsProjection'

export type ActiveReveal = {
  rowKey: string
  problemSlug: string
  verdict: ResolverVerdict
  scoreDelta: number
}

const props = withDefaults(defineProps<{
  viewMode?: 'resolver' | 'projection'
  mode: ResolverMode
  problems: ResolverProblem[]
  rows: ResolverRow[]
  solvedCounts?: number[]
  highlightedCells?: ReadonlyMap<string, ProjectionCellHighlight>
  animateMoves?: boolean
  activeTarget?: ResolverTarget | null
  activeReveal?: ActiveReveal | null
  remainingTotal?: number
  finished?: boolean
}>(), {
  viewMode: 'resolver',
  solvedCounts: undefined,
  highlightedCells: undefined,
  animateMoves: true,
  activeTarget: null,
  activeReveal: null,
  remainingTotal: 0,
  finished: false
})

const tableWrap = ref<HTMLElement | null>(null)

const isProjection = computed(() => props.viewMode === 'projection')

// 問題数が多いときに潰れない範囲で横幅を詰める
const tableDensity = computed<'normal' | 'compact' | 'dense'>(() => {
  if (props.problems.length >= 15) return 'dense'
  if (props.problems.length >= 11) return 'compact'
  return 'normal'
})

const formatTime = (time: number | undefined): string => {
  if (time == null || time === 0) return ''
  const hour = Math.floor(time / 3600)
  const min = Math.floor((time % 3600) / 60)
  const sec = time % 60
  const secStr = sec.toString().padStart(2, '0')
  const minStr = min.toString().padStart(2, '0')
  return hour ? `${hour}:${minStr}:${secStr}` : `${min}:${secStr}`
}

const atcoderColor = (rating: number | null): string => {
  if (rating === null) return 'var(--mofe-accent)'
  if (rating === 0) return 'rgb(var(--v-theme-on-surface))'
  switch (Math.floor(rating / 400)) {
    case 0:
      return 'var(--mofe-rating-grey)'
    case 1:
      return 'var(--mofe-rating-brown)'
    case 2:
      return 'var(--mofe-rating-green)'
    case 3:
      return 'var(--mofe-rating-cyan)'
    case 4:
      return 'var(--mofe-rating-blue)'
    case 5:
      return 'var(--mofe-rating-yellow)'
    case 6:
      return 'var(--mofe-rating-orange)'
    default:
      return 'var(--mofe-rating-red)'
  }
}

const rowRemainingCount = (row: ResolverRow): number => {
  let count = 0
  for (const cell of row.problems) {
    if (cell.hasHourglass) count += 1
  }
  return count
}

const isTargetCell = (rowKey: string, problemSlug: string): boolean =>
  !isProjection.value &&
  props.activeTarget?.rowKey === rowKey &&
  props.activeTarget?.problemSlug === problemSlug

const isRevealCell = (rowKey: string, problemSlug: string): boolean =>
  !isProjection.value &&
  props.activeReveal?.rowKey === rowKey &&
  props.activeReveal?.problemSlug === problemSlug

const cellHighlight = (
  rowKey: string,
  problemSlug: string
): ProjectionCellHighlight | undefined => {
  if (!isProjection.value || !props.highlightedCells) return undefined
  return props.highlightedCells.get(projectionHighlightKey(rowKey, problemSlug))
}

const verdictLabel = (reveal: ActiveReveal): string => {
  if (reveal.verdict === 'yes') return 'YES'
  if (reveal.verdict === 'partial') return `+${reveal.scoreDelta}点`
  return 'NO'
}

const isIcpcSolved = (cell: ResolverCell): boolean => cell.score != null

const scrollFocusCellIntoView = async () => {
  if (isProjection.value) return
  await nextTick()
  const wrap = tableWrap.value
  if (!wrap) return
  const cell =
    wrap.querySelector<HTMLElement>('.is-reveal-cell') ??
    wrap.querySelector<HTMLElement>('.is-target-cell')
  cell?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' })
}

watch(
  () => [
    props.activeReveal?.rowKey,
    props.activeReveal?.problemSlug,
    props.activeTarget?.rowKey,
    props.activeTarget?.problemSlug
  ],
  () => {
    scrollFocusCellIntoView()
  },
  { immediate: true }
)

const focusTable = () => {
  tableWrap.value?.focus({ preventScroll: true })
}

const scrollByOffset = (deltaY: number) => {
  const wrap = tableWrap.value
  if (!wrap) return
  wrap.scrollBy({ top: deltaY, behavior: 'smooth' })
}

const advanceAutoScroll = () => {
  const wrap = tableWrap.value
  if (!wrap) return
  if (wrap.scrollHeight <= wrap.clientHeight + 4) return
  const atBottom = wrap.scrollTop + wrap.clientHeight >= wrap.scrollHeight - 8
  if (atBottom) {
    wrap.scrollTo({ top: 0, behavior: 'smooth' })
  } else {
    const step = Math.max(120, Math.floor(wrap.clientHeight * 0.78))
    wrap.scrollBy({ top: step, behavior: 'smooth' })
  }
}

defineExpose({
  focusTable,
  scrollFocusCellIntoView,
  scrollByOffset,
  advanceAutoScroll
})
</script>

<template>
  <div
    ref="tableWrap"
    class="resolver-table__wrap"
    :class="{ 'resolver-table__wrap--projection': isProjection }"
    tabindex="-1"
    :aria-label="isProjection ? '投影用順位表' : '順位表開示テーブル'"
  >
    <v-empty-state
      v-if="rows.length === 0"
      icon="mdi-account-group-outline"
      title="参加者がいません"
      text="表示対象の参加者がいません。"
    />
    <table
      v-else
      class="resolver-table"
      :class="[
        isProjection && 'resolver-table--projection',
        tableDensity !== 'normal' && `resolver-table--${tableDensity}`
      ]"
    >
      <thead>
        <tr class="row-header">
          <th class="col-rank sticky-col">
            順位
          </th>
          <th class="col-username sticky-col">
            名前
          </th>
          <th class="col-result">
            得点
          </th>
          <th
            v-for="(problem, index) in problems"
            :key="problem.slug"
            class="col-problem"
          >
            <div>{{ problem.position }}</div>
            <div
              v-if="isProjection && solvedCounts && solvedCounts[index] != null"
              class="problem-solved"
            >
              {{ solvedCounts[index] }} AC
            </div>
          </th>
          <th
            v-if="!isProjection"
            class="col-remaining"
          >
            残り
          </th>
        </tr>
      </thead>
      <TransitionGroup
        tag="tbody"
        :name="animateMoves ? 'resolver-row' : ''"
      >
        <tr
          v-for="row in rows"
          :key="row.rowKey"
          class="row-user"
          :class="{
            'is-target-row': !isProjection && activeTarget?.rowKey === row.rowKey,
            'is-reveal-row': !isProjection && activeReveal?.rowKey === row.rowKey
          }"
        >
          <td class="col-rank sticky-col">
            {{ row.rank }}
          </td>
          <th
            class="col-username sticky-col user-name"
            :class="{ open: row.user.open }"
          >
            <div
              v-if="row.user.teamMember"
              class="team-name"
            >
              <v-icon
                icon="mdi-account-group"
                size="small"
                color="secondary"
                class="me-1"
              />
              <span>{{ row.user.name }}</span>
            </div>
            <span
              v-else
              :style="{ color: atcoderColor(row.user.atcoderRating) }"
            >
              {{ row.user.name }}
            </span>
          </th>
          <td
            v-if="mode === 'atcoder'"
            class="col-result"
          >
            <div class="score score--sum">
              <span class="point">{{ row.result.score }}</span>
              <span
                v-if="row.result.penalty"
                class="penalty"
              >
                ({{ row.result.penalty }})
              </span>
            </div>
            <div class="time">
              {{ formatTime(row.result.time) }}
            </div>
          </td>
          <td
            v-else
            class="col-result"
          >
            <div class="score score--sum">
              <span class="point">{{ row.result.score }}</span>
            </div>
            <div class="time">
              {{ row.result.time }}
            </div>
          </td>
          <td
            v-for="(cell, index) in row.problems"
            :key="`${row.rowKey}-${problems[index]!.slug}`"
            class="col-problem"
            :class="{
              'is-target-cell': isTargetCell(row.rowKey, problems[index]!.slug),
              'is-reveal-cell': isRevealCell(row.rowKey, problems[index]!.slug),
              'is-verdict-yes':
                isRevealCell(row.rowKey, problems[index]!.slug) &&
                activeReveal?.verdict === 'yes',
              'is-verdict-partial':
                isRevealCell(row.rowKey, problems[index]!.slug) &&
                activeReveal?.verdict === 'partial',
              'is-verdict-no':
                isRevealCell(row.rowKey, problems[index]!.slug) &&
                activeReveal?.verdict === 'no',
              'is-highlight-ac': cellHighlight(row.rowKey, problems[index]!.slug) === 'ac',
              'is-highlight-score-up': cellHighlight(row.rowKey, problems[index]!.slug) === 'score-up'
            }"
          >
            <div
              v-if="isRevealCell(row.rowKey, problems[index]!.slug) && activeReveal"
              class="verdict-badge"
              :class="`verdict-badge--${activeReveal.verdict}`"
            >
              {{ verdictLabel(activeReveal) }}
            </div>
            <div
              v-if="cell.hasHourglass"
              class="hourglass"
              :aria-label="`未開示の提出 ${cell.frozenCount ?? 1} 件`"
            >
              <v-icon
                icon="mdi-timer-sand"
                size="small"
              />
              <span>{{ cell.frozenCount }}</span>
            </div>
            <template v-if="mode === 'atcoder'">
              <div class="score">
                <span
                  v-if="cell.score != null"
                  class="point"
                >
                  {{ cell.score }}
                </span>
                <span
                  v-if="cell.penalty != null"
                  class="penalty"
                  :class="{ 'no-pena': cell.penalty === 0 }"
                >
                  ({{ cell.penalty }})
                </span>
              </div>
              <div class="time">
                {{ formatTime(cell.time) }}
              </div>
            </template>
            <template v-else>
              <div
                class="icpc-score"
                :class="{
                  'solved': isIcpcSolved(cell),
                  'penalty-only': !isIcpcSolved(cell) && !!cell.penalty,
                  'pending-cell': cell.hasHourglass
                }"
              >
                <div class="time">
                  <v-icon
                    v-if="isIcpcSolved(cell)"
                    icon="mdi-check"
                    size="small"
                    aria-label="正解"
                  />
                  <v-icon
                    v-else-if="cell.penalty"
                    icon="mdi-close"
                    size="small"
                    aria-label="不正解"
                  />
                  {{ formatTime(cell.time) || '-' }}
                </div>
                <div
                  v-if="cell.penalty"
                  class="penalty"
                >
                  (+{{ cell.penalty }})
                </div>
                <div
                  v-else
                  class="no-penalty"
                >
                  -
                </div>
              </div>
            </template>
          </td>
          <td
            v-if="!isProjection"
            class="col-remaining"
          >
            <span
              v-if="rowRemainingCount(row) > 0"
              class="remaining-count"
            >
              {{ rowRemainingCount(row) }}
            </span>
            <span
              v-else
              class="remaining-zero"
            >
              -
            </span>
          </td>
        </tr>
      </TransitionGroup>
    </table>
  </div>
</template>

<style scoped lang="scss">
.resolver-table__wrap {
  flex: 1 1 auto;
  overflow: auto;
  outline: none;
  // スクロール領域の内側に上・左の padding があると固定ヘッダーの外側にはみ出すため margin にする
  margin: 8px 16px 0;
  padding: 0 0 24px;
}

.resolver-table {
  // 順位列の幅と名前列の left を rem 基準の共通変数で揃え、セルごとの font-size 差による重なりを防ぐ
  --resolver-rank-width: 4.5rem;
  // border-collapse: collapse では sticky ヘッダーの外側にスクロール内容がはみ出すため separate にする
  border-collapse: separate;
  border-spacing: 0;
  text-align: center;
  margin: 0 auto;
  font-size: 0.95rem;

  td,
  th {
    box-sizing: border-box;
    border-right: var(--mofe-line) solid 1px;
    border-bottom: var(--mofe-line) solid 1px;

    &:first-child {
      border-left: var(--mofe-line-strong) solid 2px;
    }

    &:last-child {
      border-right: var(--mofe-line-strong) solid 2px;
    }
  }

  tbody tr:last-child {
    td,
    th {
      border-bottom: var(--mofe-line-strong) solid 2px;
    }
  }

  .sticky-col {
    position: sticky;
    z-index: 1;
    background: rgb(var(--v-theme-surface));
  }

  .col-rank.sticky-col {
    left: 0;
    min-width: var(--resolver-rank-width);
    width: var(--resolver-rank-width);
    max-width: var(--resolver-rank-width);
    font-weight: 700;
  }

  .col-username.sticky-col {
    left: var(--resolver-rank-width);
    min-width: 10em;
    box-shadow: 1px 0 0 var(--mofe-line);
  }

  .row-header {
    th {
      position: sticky;
      top: 0;
      z-index: 3;
      background: var(--mofe-head-bg);
      padding: 0.5rem 0.6rem;
      border-top: 2px solid var(--mofe-line-strong);
      border-bottom: 2px solid var(--mofe-line-strong);
      white-space: nowrap;
    }

    .sticky-col {
      z-index: 4;
    }

    .col-result {
      min-width: 6.5em;
    }

    .col-problem {
      min-width: 6em;
    }

    .col-remaining {
      min-width: 4em;
    }

    .problem-solved {
      font-size: 0.78em;
      font-weight: 600;
      color: var(--mofe-ac-fg);
      margin-top: 2px;
    }
  }

  .row-user {
    background-color: rgb(var(--v-theme-surface));

    &:nth-child(even) {
      background-color: var(--mofe-stripe-bg);

      .sticky-col {
        background: var(--mofe-stripe-bg);
      }
    }

    &.is-target-row,
    &.is-target-row .sticky-col {
      background-color: var(--mofe-self-bg);
    }

    .user-name {
      padding: 0.3rem 0.6rem;
      text-align: left;
      white-space: nowrap;

      &.open {
        font-style: italic;
      }

      .team-name {
        display: inline-flex;
        align-items: center;
        font-weight: 700;
      }
    }

    td {
      padding: 0.25rem 0.5rem;
      position: relative;
      vertical-align: middle;
    }

    .col-problem {
      min-width: 6em;
      transition: background-color 0.25s ease, box-shadow 0.25s ease;

      &.is-target-cell {
        box-shadow: inset 0 0 0 3px rgb(var(--v-theme-warning));
        background-color: rgba(var(--v-theme-warning), 0.16);
      }

      &.is-verdict-yes {
        background-color: var(--mofe-solved-bg);
        box-shadow: inset 0 0 0 3px var(--mofe-ac-fg);
      }

      &.is-verdict-partial {
        background-color: rgba(var(--v-theme-info), 0.22);
        box-shadow: inset 0 0 0 3px rgb(var(--v-theme-info));
      }

      &.is-verdict-no {
        background-color: var(--mofe-penalty-bg);
        box-shadow: inset 0 0 0 3px var(--mofe-penalty-fg);
      }

      &.is-highlight-ac {
        background-color: var(--mofe-solved-bg);
        box-shadow: inset 0 0 0 3px var(--mofe-ac-fg);
      }

      &.is-highlight-score-up {
        background-color: rgba(var(--v-theme-info), 0.22);
        box-shadow: inset 0 0 0 3px rgb(var(--v-theme-info));
      }
    }

    .verdict-badge {
      display: inline-block;
      padding: 1px 8px;
      margin-bottom: 2px;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      line-height: 1.4;

      &--yes {
        background: var(--mofe-ac-fg);
        color: #ffffff;
      }

      &--partial {
        background: rgb(var(--v-theme-info));
        color: #ffffff;
      }

      &--no {
        background: var(--mofe-penalty-fg);
        color: #ffffff;
      }
    }

    .hourglass {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 2px;
      color: rgb(var(--v-theme-warning));
      font-weight: 700;
      font-size: 0.9rem;
    }

    .score {
      font-size: 1rem;

      .point {
        color: var(--mofe-ac-fg);
        font-weight: 600;
      }

      .penalty {
        color: var(--mofe-wa-fg);
        font-size: 0.82em;

        &.no-pena {
          color: var(--mofe-muted);
        }
      }
    }

    .score--sum .point {
      color: var(--mofe-sum-fg);
      font-weight: 700;
    }

    .time {
      color: var(--mofe-muted);
      font-size: 0.85rem;
    }

    .icpc-score {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      margin: 2px 4px;
      padding: 4px 6px;
      border-radius: 4px;

      &.solved {
        background: var(--mofe-solved-bg);
      }

      &.penalty-only {
        background: var(--mofe-penalty-bg);
      }

      &.pending-cell:not(.solved) {
        border: 1px dashed rgb(var(--v-theme-warning));
      }

      .time {
        color: rgb(var(--v-theme-on-surface));
        font-size: 1.05rem;
      }

      &.solved .penalty {
        color: rgb(var(--v-theme-on-surface));
      }

      .penalty {
        color: var(--mofe-penalty-fg);
        font-weight: 700;
        font-size: 0.9rem;
      }

      .no-penalty {
        color: inherit;
        font-size: 0.9rem;
      }
    }

    .remaining-count {
      display: inline-block;
      min-width: 1.8em;
      padding: 1px 6px;
      border-radius: 999px;
      background: rgba(var(--v-theme-warning), 0.18);
      color: rgb(var(--v-theme-warning));
      font-weight: 700;
      font-size: 0.85rem;
    }

    .remaining-zero {
      color: var(--mofe-muted);
    }
  }

  &--projection {
    --resolver-rank-width: 5rem;
    font-size: 1.15rem;

    .row-header {
      th {
        font-size: 1.15rem;
      }

      .col-result {
        min-width: 7.5em;
      }

      .col-problem {
        min-width: 6.8em;
      }

      .problem-solved {
        font-size: 0.85rem;
      }
    }

    .row-user {
      .col-rank {
        font-size: 1.35rem;
      }

      .col-problem {
        min-width: 6.8em;
      }

      .score {
        font-size: 1.25rem;
      }

      .score--sum {
        .point {
          font-size: 1.4rem;
        }

        .penalty {
          font-size: 1rem;
        }
      }

      .time {
        font-size: 1rem;
      }

      .hourglass {
        font-size: 1.1rem;
      }

      .icpc-score {
        .time {
          font-size: 1.3rem;
        }

        .penalty,
        .no-penalty {
          font-size: 1.05rem;
        }
      }
    }
  }

  // 11〜14 問: 潰れない範囲で余白と列幅を少し詰める
  &--compact {
    --resolver-rank-width: 4.2rem;

    .col-username.sticky-col {
      min-width: 8em;
      max-width: 12em;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .row-header {
      th {
        padding: 0.4rem 0.35rem;
      }

      .col-result {
        min-width: 5.8em;
      }

      .col-problem {
        min-width: 5em;
      }
    }

    .row-user {
      td {
        padding: 0.2rem 0.3rem;
      }

      .col-problem {
        min-width: 5em;
      }

      .score {
        white-space: nowrap;
      }

      .icpc-score {
        margin: 1px 2px;
        padding: 3px 4px;
      }
    }
  }

  // 15 問以上（17 問など）: Full HD プロジェクターに収まりやすいよう最小限の横幅に詰める
  &--dense {
    --resolver-rank-width: 3.6rem;
    font-size: 1rem;

    .col-username.sticky-col {
      min-width: 7em;
      max-width: 10.5em;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .row-header {
      th {
        padding: 0.35rem 0.2rem;
        font-size: 1rem;
      }

      .col-result {
        min-width: 5em;
      }

      .col-problem {
        min-width: 4.1em;
      }

      .problem-solved {
        font-size: 0.78rem;
      }
    }

    .row-user {
      .col-rank {
        font-size: 1.15rem;
      }

      .user-name {
        padding: 0.25rem 0.4rem;
      }

      td {
        padding: 0.18rem 0.2rem;
      }

      .col-problem {
        min-width: 4.1em;
      }

      .score {
        font-size: 1.05rem;
        white-space: nowrap;
      }

      .score--sum {
        .point {
          font-size: 1.2rem;
        }

        .penalty {
          font-size: 0.85rem;
        }
      }

      .time {
        font-size: 0.85rem;
        white-space: nowrap;
      }

      .hourglass {
        font-size: 0.95rem;
      }

      .icpc-score {
        margin: 1px;
        padding: 2px 3px;

        .time {
          font-size: 1.05rem;
          white-space: nowrap;
        }

        .penalty,
        .no-penalty {
          font-size: 0.88rem;
        }
      }
    }
  }
}

.resolver-row-move {
  transition: transform 1.1s cubic-bezier(0.22, 1, 0.36, 1);
}
</style>
