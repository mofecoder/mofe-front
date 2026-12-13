<script lang="ts" setup>
import type { LocationQueryValue } from 'vue-router'
import type { Standing, StandingData } from '~/types/standings'
import { contestsApi } from '~/utils/apis'

definePageMeta({
  layout: 'contest'
})

const route = useRoute()
const router = useRouter()
const { contest, contestName, updateContest } = useContest()
const dayjs = useDayjs()

useHead(() => ({
  title: `順位表 - ${contest.value?.name}`,
  titleTemplate: null
}))

const banTarget = ref<Standing['user'] | null>(null)
watch(contestName, () => {
  banTarget.value = null
})

function parseFrozenViewQuery(
  value: LocationQueryValue | LocationQueryValue[] | undefined
): boolean {
  const first = Array.isArray(value) ? value[0] : value
  return first === 'true'
}

const closedMode = ref(false)
const teamMode = ref(false)
// 初回の useAsyncData より前に URL クエリから確定させ、SSR・再読み込み・別タブでも最初から同じ指定を送る
const frozenView = ref(parseFrozenViewQuery(route.query.frozen_view))
const sortColumn = ref<string | null>(null)
const sortOrder = ref<'asc' | 'desc' | null>(null)
const contestsRepo = contestsApi()

const query = computed(() => ({
  excludeOpen: closedMode.value,
  teamOnly: teamMode.value,
  frozenView: frozenView.value,
  sortColumn: sortColumn.value,
  order: sortOrder.value
}))

const activeQueryKey = computed(() =>
  JSON.stringify({
    contestName: contestName.value,
    ...query.value
  })
)

type StandingEnvelope = {
  key: string
  data: StandingData
}

let requestSeq = 0

// key に条件を含めて、条件が変わったら再取得する。
// 過去の凍結前レスポンスや OFF 時の応答が混ざらないよう、初回ハイドレーション以外はキャッシュを再利用しない
const {
  data: standingEnvelope,
  error: standingError,
  status,
  refresh
} = await useAsyncData<StandingEnvelope | null>(
  () => `standings:${contestName.value}:${JSON.stringify(query.value)}`,
  async () => {
    const seq = ++requestSeq
    const key = activeQueryKey.value
    const currentQuery = { ...query.value }
    const res = await contestsRepo.standings(contestName.value!, currentQuery)
    // 条件切り替え前の遅延応答で上書きしない
    if (seq !== requestSeq || key !== activeQueryKey.value) {
      return standingEnvelope.value ?? null
    }
    return { key, data: res }
  },
  {
    lazy: true,
    getCachedData: (key, nuxtApp, ctx) => {
      if (ctx.cause !== 'initial') return undefined
      return nuxtApp.payload.data[key]
    }
  }
)

watch(
  () => route.query.frozen_view,
  (val) => {
    const next = parseFrozenViewQuery(val)
    if (frozenView.value !== next) {
      // 切り替え中は旧条件の表・問題別統計をすぐ隠す
      standingEnvelope.value = null
      frozenView.value = next
    }
  }
)

const setFrozenView = (value: boolean) => {
  if (frozenView.value === value) return
  standingEnvelope.value = null
  frozenView.value = value
  const nextQuery = { ...route.query }
  if (value) {
    nextQuery.frozen_view = 'true'
  } else {
    delete nextQuery.frozen_view
  }
  router.replace({ query: nextQuery })
}

const now = ref(Date.now())
const freezeAt = computed(() => {
  const minutes = contest.value?.freezeMinutes
  if (!contest.value || !minutes || minutes <= 0) return null
  return dayjs(contest.value.endAt).subtract(minutes, 'minute')
})
const isFreezeScheduled = computed(() => {
  if (!contest.value || contest.value.frozen || !freezeAt.value) return false
  return dayjs(now.value).isBefore(freezeAt.value)
})
const showFrozenViewSwitch = computed(() =>
  Boolean(
    contest.value?.isWriterOrTester &&
    (contest.value.frozen || isFreezeScheduled.value)
  )
)

// 凍結が始まった・解除されたことを反映するため、コンテストも読み直す (質問は読み直さない)
const reload = async () => {
  now.value = Date.now()
  await Promise.all([refresh(), updateContest(false)])
  // 凍結開始直前に順位表が返っていた場合は、凍結版を取り直す
  if (
    frozenView.value &&
    contest.value?.frozen &&
    standingEnvelope.value &&
    !standingEnvelope.value.data.frozen
  ) {
    await refresh()
  }
}

watch(contest, () => {
  now.value = Date.now()
})

// 現在の条件と整合する取得結果だけを描画する。失敗時や切り替え中に旧条件の表を戻さない
const currentStandingData = computed<StandingData | null>(() => {
  if (standingError.value) return null
  const envelope = standingEnvelope.value
  if (!envelope || envelope.key !== activeQueryKey.value) return null
  // 凍結中かつ予約 ON なのに凍結前の応答が残っている場合は、現在の凍結中に取得したと確認できるまで隠す
  if (frozenView.value && contest.value?.frozen && !envelope.data.frozen) {
    return null
  }
  return envelope.data
})

const standingErrorMessage = computed(() =>
  standingError.value
    ? getErrorMessage(standingError.value, '順位表の取得に失敗しました。')
    : null
)

const problems = computed(() => currentStandingData.value?.problems || [])
const standings = computed(() => currentStandingData.value?.standings)

const showSubmissions = computed(() =>
  contest.value
    ? dayjs(contest.value.endAt).isBefore(dayjs()) ||
    contest.value.isWriterOrTester
    : false
)
const submissionsPath = computed(() =>
  showSubmissions.value && contest.value
    ? `/contests/${contest.value.slug}/submissions`
    : null
)

const { pause, resume, isActive } = useIntervalFn(
  async () => {
    await reload()
  },
  computed(() => (contest.value?.isAdmin ? 5000 : 30000)),
  { immediate: false }
)
</script>

<template>
  <div>
    <v-no-ssr v-if="contest">
      <v-alert
        v-if="currentStandingData?.frozen"
        type="warning"
        variant="tonal"
        class="mt-4"
        icon="mdi-snowflake"
        title="順位表は凍結中です"
        text="凍結後の提出は反映されていません。? は、凍結後に提出された数です。"
      />
      <v-alert
        v-else-if="contest.frozen && !frozenView"
        type="info"
        variant="tonal"
        class="mt-4"
        icon="mdi-snowflake-melt"
        title="参加者に対する順位表は凍結中です"
        text="凍結されていない順位表を表示しています。"
      />
      <v-alert
        v-else-if="frozenView && isFreezeScheduled"
        type="info"
        variant="tonal"
        class="mt-4"
        icon="mdi-snowflake-alert"
        title="凍結表示を予約中です（現在は通常表示）"
        text="凍結開始後は参加者と同じ凍結表示に切り替わります。"
      />
      <div
        v-if="contest.isAdmin || showFrozenViewSwitch"
        class="d-flex flex-wrap align-center justify-space-between ga-2 mt-2 mb-2"
      >
        <v-switch
          v-if="showFrozenViewSwitch"
          :model-value="frozenView"
          :label="
            contest.frozen
              ? '参加者と同じ凍結表示で見る'
              : '凍結開始後は参加者と同じ表示にする'
          "
          color="primary"
          density="compact"
          hide-details
          @update:model-value="setFrozenView(Boolean($event))"
        />
        <v-btn
          v-if="contest.isAdmin"
          color="secondary"
          variant="tonal"
          prepend-icon="mdi-projector-screen"
          :to="`/contests/${contest.slug}/projection`"
        >
          投影用順位表
        </v-btn>
      </div>
      <v-alert
        v-if="standingErrorMessage"
        type="error"
        variant="tonal"
        class="mt-4"
        title="順位表を取得できませんでした"
        :text="standingErrorMessage"
      >
        <template #append>
          <v-btn
            variant="outlined"
            size="small"
            @click="reload"
          >
            再試行
          </v-btn>
        </template>
      </v-alert>
      <v-card v-else-if="!standings">
        <v-card-title>順位表</v-card-title>
        <v-card-text>
          <v-skeleton-loader type="table-thead, table-row@8" />
        </v-card-text>
      </v-card>
      <template v-else>
        <ContestsStandingsTable
          v-model:closed-mode="closedMode"
          v-model:team-mode="teamMode"
          v-model:sort-column="sortColumn"
          v-model:sort-order="sortOrder"
          :loading="status === 'pending'"
          :problems="problems"
          :standings="standings"
          :can-ban="contest.isAdmin"
          :mode="contest.standingsMode"
          :team="contest.allowTeamRegistration"
          :exclude-open="
            contest.allowOpenRegistration && contest.registrationRestriction
          "
          :submissions-path="submissionsPath"
          @ban="banTarget = $event"
          @reload="reload"
        />
        <ContestsStandingsBanDialog
          v-if="contest.isAdmin && banTarget"
          :slug="contest.slug"
          :user="banTarget"
          @close="banTarget = null"
          @reload="reload"
        />
      </template>
      <div class="d-flex align-center mt-4">
        <v-btn
          variant="outlined"
          :color="isActive ? 'secondary' : undefined"
          @click="isActive ? pause() : resume()"
        >
          自動更新：{{ isActive ? '有効' : '無効' }}
        </v-btn>
        <span class="ml-3 text-body-small text-medium-emphasis">
          {{ contest.isAdmin ? 5 : 30 }} 秒ごとに更新します
        </span>
      </div>
    </v-no-ssr>
  </div>
</template>

<style scoped></style>
