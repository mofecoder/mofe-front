<script setup lang="ts">
import type { StandingProblem, Standing } from '~/types/standings'
import { useUserStore } from '~/store/user'

const PAGE_SIZE = 100

const props = defineProps<{
  problems: StandingProblem[]
  standings: Standing[]
  mode: string
  canBan?: boolean
  team?: boolean
  loading?: boolean
  excludeOpen?: boolean
  closedMode?: boolean
  teamMode?: boolean
  sortColumn: string | null
  sortOrder: 'asc' | 'desc' | null
  submissionsPath: string | null
}>()

const emit = defineEmits<{
  'ban': [Standing['user']]
  'reload': []
  'update:closedMode': [boolean]
  'update:teamMode': [boolean]
  'update:showTeamMembers': [boolean]
  'update:sortColumn': [string | null]
  'update:sortOrder': ['asc' | 'desc' | null]
}>()

const formatTime = (time: number | undefined): string => {
  if (!time) return ''
  const hour = Math.floor(time / 3600)
  const min = Math.floor((time % 3600) / 60)
  const sec = time % 60
  const secStr = sec.toString().padStart(2, '0')
  const minStr = min.toString().padStart(2, '0')
  return hour ? `${hour}:${minStr}:${secStr}` : `${min}:${secStr}`
}

const route = useRoute()
const contestName = computed(() => route.params.contestName)
const teamModeComputed = computed({
  get: () => props.teamMode,
  set: (value) => emit('update:teamMode', value)
})

const closedModeComputed = computed({
  get: () => props.closedMode,
  set: (value) => emit('update:closedMode', value)
})

const showTeamMembers = ref(false)

// 自分の行 (個人参加は名前、チーム参加はメンバーに自分がいる行)
const myName = computed(() => useUserStore().user?.name)
const isSelf = (row: Standing) =>
  !!myName.value &&
  (row.user.name === myName.value ||
    (row.user.teamMember?.includes(myName.value) ?? false))

// v-text-field のクリアのアイコンは null を入れる
const search = ref<string | null>('')
const filtered = computed(() => {
  const q = (search.value ?? '').trim().toLowerCase()
  if (!q) return props.standings
  return props.standings.filter(
    (row) =>
      row.user.name.toLowerCase().includes(q) ||
      (row.user.teamMember ?? []).some((m) => m.toLowerCase().includes(q))
  )
})

const page = ref(1)
const pageCount = computed(() =>
  Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE))
)
const pageRows = computed(() =>
  filtered.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE)
)
// 絞り込みや人数が変わって、今のページが無くなったら戻す
watch([search, pageCount], () => {
  if (page.value > pageCount.value || search.value) page.value = 1
})

const tableWrap = ref<HTMLElement>()
async function scrollToMe() {
  const index = filtered.value.findIndex(isSelf)
  if (index < 0) return
  page.value = Math.floor(index / PAGE_SIZE) + 1
  await nextTick()
  tableWrap.value
    ?.querySelector('.row-self')
    ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}
const hasMe = computed(() => props.standings.some(isSelf))

function updateSort(column: string | null) {
  if (!column) {
    emit('update:sortColumn', null)
    emit('update:sortOrder', null)
  } else if (column === props.sortColumn) {
    if (props.sortOrder === 'desc') emit('update:sortOrder', 'asc')
    else {
      emit('update:sortColumn', null)
      emit('update:sortOrder', null)
    }
  } else {
    emit('update:sortColumn', column)
    emit('update:sortOrder', 'desc')
  }
}
</script>

<template>
  <v-card :loading="loading">
    <v-card-title>順位表</v-card-title>
    <v-card-text class="standings">
      <div class="mb-4">
        <v-btn
          color="secondary"
          variant="tonal"
          prepend-icon="mdi-reload"
          @click="$emit('reload')"
        >
          更新する
        </v-btn>
        <div class="standings-checkbox-wrapper">
          <v-checkbox
            v-if="team"
            v-model="teamModeComputed"
            label="チーム参加のみ表示"
            color="primary"
            density="compact"
            hide-details
          />
          <v-checkbox
            v-if="team"
            v-model="showTeamMembers"
            label="チームメンバーを常に表示"
            color="action-purple"
            density="compact"
            hide-details
          />
          <v-checkbox
            v-if="excludeOpen"
            v-model="closedModeComputed"
            label="オープン参加を非表示"
            color="secondary"
            density="compact"
            persistent-hint
            :hint="
              teamModeComputed
                ? ''
                : `斜体のユーザ${team ? '・チーム' : ''}がオープン参加です`
            "
          />
        </div>
      </div>
      <div class="standings__tools">
        <v-text-field
          v-model="search"
          class="standings__search"
          label="ユーザ名で検索"
          prepend-inner-icon="mdi-magnify"
          density="compact"
          variant="outlined"
          hide-details
          clearable
        />
        <v-btn
          v-if="hasMe"
          variant="tonal"
          color="warning"
          prepend-icon="mdi-account-arrow-down"
          @click="scrollToMe"
        >
          自分の順位へ
        </v-btn>
      </div>
      <v-pagination
        v-if="pageCount > 1"
        v-model="page"
        class="my-2"
        :length="pageCount"
        :total-visible="7"
        density="comfortable"
      />
      <v-empty-state
        v-if="standings.length === 0"
        icon="mdi-account-group-outline"
        title="参加者がいません"
        text="参加登録をした人がここに表示されます。"
      />
      <v-empty-state
        v-else-if="filtered.length === 0"
        icon="mdi-account-search-outline"
        title="見つかりません"
        text="検索条件に一致するユーザは見つかりませんでした。"
      />
      <div
        v-show="filtered.length > 0"
        ref="tableWrap"
        class="standings__wrap"
      >
        <table class="standings__table">
          <thead>
            <tr class="row-header">
              <th class="col-rank sticky-col">
                <button
                  type="button"
                  class="sort-button"
                  aria-label="並び替えを解除して順位順に戻す"
                  @click="updateSort(null)"
                >
                  順位
                </button>
              </th>
              <th class="col-username sticky-col">
                ユーザ名
              </th>
              <th class="col-result">
                得点
              </th>
              <th
                v-for="problem in problems"
                :key="problem.slug"
                class="col-problem"
                :aria-sort="
                  sortColumn === problem.position
                    ? sortOrder === 'desc' ? 'descending' : 'ascending'
                    : 'none'
                "
              >
                <v-tooltip
                  v-if="problem.name"
                  :text="problem.name"
                  location="top"
                >
                  <template #activator="{ props: tooltipProps }">
                    <NuxtLink
                      v-bind="tooltipProps"
                      :to="`/contests/${contestName}/tasks/${problem.slug}`"
                    >
                      {{ problem.position }}
                    </NuxtLink>
                  </template>
                </v-tooltip>
                <NuxtLink
                  v-else
                  :to="`/contests/${contestName}/tasks/${problem.slug}`"
                >
                  {{ problem.position }}
                </NuxtLink>
                <button
                  type="button"
                  class="sort-button ms-2"
                  :aria-label="`${problem.position} の得点で並び替え`"
                  @click="updateSort(problem.position)"
                >
                  <v-icon
                    :class="[
                      'sort-icon',
                      sortColumn === problem.position &&
                        sortOrder == 'desc' &&
                        'sort-reverse'
                    ]"
                    size="small"
                    :color="sortColumn === problem.position ? 'success' : undefined"
                  >
                    {{
                      sortColumn !== problem.position
                        ? 'mdi-sort'
                        : sortOrder === 'desc'
                          ? 'mdi-sort-descending'
                          : 'mdi-sort-ascending'
                    }}
                  </v-icon>
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="user in pageRows"
              :key="user.user.name"
              class="row-user"
              :class="{ 'row-self': isSelf(user) }"
            >
              <td class="col-rank sticky-col">
                {{ user.rank }}
              </td>
              <th
                class="user-name col-username sticky-col"
                :class="user.user.open && 'open'"
              >
                <ContestsStandingsUserName
                  :user="user.user"
                  :can-ban="canBan"
                  :show-team-members="showTeamMembers"
                  :submissions="submissionsPath"
                  @ban="emit('ban', user.user)"
                />
              </th>
              <td
                v-if="mode === 'atcoder'"
                class="col-result"
              >
                <div class="score score--sum">
                  <span class="point">{{ user.result.score }}</span>
                  <span
                    v-if="user.result.penalty"
                    class="penalty"
                  >
                    ({{ user.result.penalty }})
                  </span>
                </div>
                <div class="time">
                  {{ formatTime(user.result.time) }}
                </div>
              </td>
              <td
                v-else
                class="col-result"
              >
                <div class="score score--sum">
                  <span class="point">{{ user.result.score }}</span>
                </div>
                <div class="time">
                  {{ user.result.time }}
                </div>
              </td>
              <td
                v-for="(problem, index) in user.problems"
                :key="`${problems[index]!.slug}-${user.user.name}`"
                class="col-problem"
              >
                <div
                  v-if="problem.frozenCount"
                  class="frozen"
                  :aria-label="`凍結後の提出 ${problem.frozenCount} 件`"
                >
                  <v-icon
                    icon="mdi-help"
                    size="small"
                  />
                  {{ problem.frozenCount }}
                </div>
                <template v-if="mode === 'atcoder'">
                  <div class="score">
                    <span class="point">{{ problem.score }}</span>
                    <span
                      v-if="problem.penalty != null"
                      class="penalty"
                      :class="{ 'no-pena': problem.penalty === 0 }"
                    >
                      ({{ problem.penalty }})
                    </span>
                  </div>
                  <div class="time">
                    {{ formatTime(problem.time) }}
                  </div>
                </template>
                <template v-else>
                  <div
                    class="icpc-score"
                    :class="{
                      'solved': !!problem.score,
                      'penalty-only': !problem.score && !!problem.penalty
                    }"
                  >
                    <div class="time">
                      <!-- 色だけで区別しないよう、正解 / 不正解のアイコンも出す -->
                      <v-icon
                        v-if="problem.score"
                        icon="mdi-check"
                        size="small"
                        aria-label="正解"
                      />
                      <v-icon
                        v-else-if="problem.penalty"
                        icon="mdi-close"
                        size="small"
                        aria-label="不正解"
                      />
                      {{ formatTime(problem.time) || '-' }}
                    </div>
                    <div
                      v-if="problem.penalty"
                      class="penalty"
                    >
                      (+{{ problem.penalty }})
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
            </tr>
          </tbody>
          <tfoot>
            <tr class="row-footer">
              <th
                colspan="2"
                scope="row"
              >
                <span class="solved">正解者数</span>
                <span class="tried"> / 提出者数</span>
              </th>
              <td />
              <td
                v-for="problem in problems"
                :key="`foot-${problem.slug}`"
              >
                <span class="solved">{{ problem.solved }}</span>
                <span class="tried"> / {{ problem.tried }}</span>
              </td>
            </tr>
            <tr class="row-fa">
              <th
                colspan="2"
                scope="row"
              >
                <span class="head">最速正解者</span>
              </th>
              <td />
              <td
                v-for="problem in problems"
                :key="`foot-${problem.slug}`"
              >
                <template v-if="problem.firstAccept">
                  <p class="user">
                    <ContestsStandingsUserName
                      :user="problem.firstAccept.user"
                    />
                  </p>
                  <p
                    class="time"
                    v-text="formatTime(problem.firstAccept.time)"
                  />
                </template>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <v-pagination
        v-if="pageCount > 1"
        v-model="page"
        class="my-2"
        :length="pageCount"
        :total-visible="7"
        density="comfortable"
      />
    </v-card-text>
  </v-card>
</template>

<style scoped lang="scss">
@use '@/styles/card-reset';
.standings__tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-top: 8px;
}
.standings__search {
  max-width: 320px;
}
.standings-checkbox-wrapper {
  display: flex;
  flex-wrap: wrap;
  column-gap: 24px;
}
.standings {
  @include card-reset.card-text-reset();

  font-size: 0.875rem;
  letter-spacing: 0.0178571429em;

  &__wrap {
    text-wrap: avoid;
    margin-top: 1em;
    overflow: auto;
    max-height: 80vh;
  }

  &__table {
    // border-collapse: collapse では sticky ヘッダーの外側にスクロール内容がはみ出すため separate にする
    border-collapse: separate;
    border-spacing: 0;
    text-align: center;
    margin: 0 auto;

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

    tfoot tr:last-child {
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
      min-width: 4.5em;
      width: 4.5em;
      max-width: 4.5em;
    }
    .col-username.sticky-col {
      left: 4.5em;
      min-width: 8em;
      box-shadow: 1px 0 0 var(--mofe-line);
    }

    .sort-button {
      background: none;
      border: 0;
      padding: 2px;
      cursor: pointer;
      color: inherit;
      font: inherit;
      border-radius: 4px;

      &:focus-visible {
        outline: 2px solid rgb(var(--v-theme-primary));
        outline-offset: 2px;
      }
    }

    .row-header {
      th {
        position: sticky;
        top: 0;
        z-index: 3;
        background: var(--mofe-head-bg);
        border-top: var(--mofe-line-strong) solid 2px;
        border-bottom: var(--mofe-line-strong) solid 2px;
      }

      .sticky-col {
        z-index: 4;
      }

      .col-result {
        min-width: 6em;
      }

      .col-problem {
        min-width: 5.5em;

        .sort-reverse {
          transform: scaleY(-1);
        }
      }
    }

    .row-user {
      .user-name {
        color: var(--mofe-accent);
        padding: 0 0.3em;

        &.open {
          font-style: italic;
        }

        :deep(a) {
          text-decoration: none;
        }
      }

      td {
        padding: 0.2em 0;
      }

      .col-result,
      .col-problem {
        padding-left: 0.6em;
        padding-right: 0.6em;
      }

      .score {
        flex-direction: column;
        justify-content: space-between;
        font-size: 0.95rem;
        .point {
          color: var(--mofe-ac-fg);
          font-weight: 500;
        }

        .penalty {
          color: var(--mofe-wa-fg);
          font-size: 0.8em;

          &.no-pena {
            color: var(--mofe-muted);
          }
        }
      }
      .frozen {
        color: rgb(var(--v-theme-warning));
        font-weight: bold;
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
        padding: 6px;

        &.solved {
          background: var(--mofe-solved-bg);
        }
        &.penalty-only {
          background: var(--mofe-penalty-bg);
        }

        .time {
          color: rgb(var(--v-theme-on-surface));
          font-size: 19px;
        }

        &.solved .penalty {
          color: rgb(var(--v-theme-on-surface));
        }

        .penalty {
          color: var(--mofe-penalty-fg);
          font-weight: bold;
          font-size: 16px;
        }

        .no-penalty {
          color: inherit;
          font-size: 16px;
        }
      }

      .score--sum .point {
        color: var(--mofe-sum-fg);
        font-weight: bold;
      }

      &__no-rating {
        color: var(--mofe-accent);
      }
    }

    tfoot th {
      position: sticky;
      left: 0;
      z-index: 1;
      background: var(--mofe-foot-bg);
      box-shadow: 1px 0 0 var(--mofe-line);
    }

    .row-footer {
      border: solid var(--mofe-line);
      border-width: 1px 0 1px;
      font-size: 0.8rem;

      .solved {
        color: var(--mofe-ac-fg);
        font-weight: bold;
      }

      .tried {
        color: var(--mofe-muted);
      }
    }

    .row-fa {
      .user {
        color: var(--mofe-accent);
        font-size: 0.9em;
        font-weight: bold;
        padding: 0 0.25em;
      }

      .time {
        color: var(--mofe-muted);
        font-size: 0.8rem;
      }

      .head {
        color: var(--mofe-muted);
      }

      p {
        margin: 2px 0 2px;
      }
    }

    th {
      padding: 0.3rem 0;
    }

    /* 背景色関連 */
    thead {
      background-color: var(--mofe-head-bg);
    }

    tr:nth-child(even) {
      background-color: var(--mofe-stripe-bg);

      .sticky-col {
        background: var(--mofe-stripe-bg);
      }
    }

    .row-self,
    .row-self .sticky-col {
      background-color: var(--mofe-self-bg) !important;
      font-weight: bold;
    }

    .row-fa,
    .row-footer {
      background-color: var(--mofe-foot-bg) !important;
    }
  }
}
</style>
