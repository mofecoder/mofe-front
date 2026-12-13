<script lang="ts" setup>
import type { ContestDetail } from '~/types/contest'
import { useUserStore } from '~/store/user'
import { contestsApi } from '~/utils/apis'
import {
  buildProjectionTableData,
  checkContestStartedOnServer,
  DEFAULT_PROJECTION_SETTINGS,
  detectProjectionHighlights,
  loadProjectionSettings,
  saveProjectionSettings,
  type ProjectionCellHighlight,
  type ProjectionSettings,
  type ProjectionTableData
} from '~/utils/standingsProjection'

definePageMeta({
  layout: false,
  middleware: ['authenticated']
})

const route = useRoute()
const router = useRouter()
const dayjs = useDayjs()
const userStore = useUserStore()
const contestsRepo = contestsApi()

const contestName = computed(() => {
  const p = route.params.contestName
  return Array.isArray(p) ? p[0] : p
})

// 権限確認・コンテスト情報
const contest = ref<ContestDetail | null>(null)
const checkingAuth = ref(true)
const authorized = ref(false)
const authError = ref<string | null>(null)

// 設定（コンテストごとに localStorage へ保存・復元）
const settings = reactive<ProjectionSettings>({ ...DEFAULT_PROJECTION_SETTINGS })
const storageAvailable = ref(true)

// 開始確認・表示状態
const serverStarted = ref(false)
const startRetryCount = ref(0)
const startCheckError = ref<string | null>(null)
const emptyProblemsRetryCount = ref(0)

// 順位表データ・演出状態
const tableData = ref<ProjectionTableData | null>(null)
const lastUpdatedAt = ref<string | null>(null)
const fetchError = ref<string | null>(null)
const isFetching = ref(false)
const animateMoves = ref(false)
const highlightedCells = ref<ReadonlyMap<string, ProjectionCellHighlight>>(new Map())

// 凍結解除保護
const hadSeenFrozen = ref(false)
const hadPreFreezeSchedule = ref(false)
const unfreezeDetected = ref(false)
const allowPublicAfterUnfreeze = ref(false)
const lastFrozenSnapshot = ref<{
  filterKey: string
  data: ProjectionTableData
  updatedAt: string
} | null>(null)
const pendingPublicData = ref<{
  filterKey: string
  data: ProjectionTableData
  updatedAt: string
} | null>(null)

// UI 状態
const showSettings = ref(false)
const showHelp = ref(false)
const isFullscreen = ref(false)
const nowMs = ref(Date.now())

const projectionRoot = ref<HTMLElement | null>(null)
const tableRef = ref<{
  focusTable: () => void
  scrollByOffset: (deltaY: number) => void
  advanceAutoScroll: () => void
} | null>(null)

useHead(() => ({
  title: contest.value ? `投影用順位表 - ${contest.value.name}` : '投影用順位表'
}))

// 非同期競合・離脱・slug 切替対策
let sessionToken = 0
let requestSeq = 0
let canAnimateNextUpdate = false
let startTriggeredAtZero = false

let clockTimer: number | null = null
let refreshTimer: number | null = null
let startPollTimer: number | null = null
let scrollTimer: number | null = null
let highlightTimer: number | null = null

function clearClockTimer() {
  if (clockTimer !== null) {
    window.clearInterval(clockTimer)
    clockTimer = null
  }
}

function clearRefreshTimer() {
  if (refreshTimer !== null) {
    window.clearTimeout(refreshTimer)
    refreshTimer = null
  }
}

function clearStartPollTimer() {
  if (startPollTimer !== null) {
    window.clearTimeout(startPollTimer)
    startPollTimer = null
  }
}

function clearScrollTimer() {
  if (scrollTimer !== null) {
    window.clearInterval(scrollTimer)
    scrollTimer = null
  }
}

function clearHighlightTimer() {
  if (highlightTimer !== null) {
    window.clearTimeout(highlightTimer)
    highlightTimer = null
  }
}

function clearAllTimers() {
  clearClockTimer()
  clearRefreshTimer()
  clearStartPollTimer()
  clearScrollTimer()
  clearHighlightTimer()
}

const currentFilterKey = computed(() =>
  JSON.stringify({
    excludeOpen: settings.excludeOpen,
    teamOnly: settings.teamOnly
  })
)

const contestEnded = computed(() => {
  if (!contest.value) return false
  return nowMs.value >= dayjs(contest.value.endAt).valueOf()
})

const freezeAtMs = computed(() => {
  const detail = contest.value
  if (!detail?.freezeMinutes || detail.freezeMinutes <= 0) return null
  return dayjs(detail.endAt).subtract(detail.freezeMinutes, 'minute').valueOf()
})

const unfreezeAtFormatted = computed(() => {
  if (!contest.value?.unfreezeAt) return null
  return dayjs(contest.value.unfreezeAt).format('YYYY/MM/DD HH:mm')
})

const canGoToResolver = computed(() =>
  Boolean(
    authorized.value &&
    serverStarted.value &&
    contest.value?.isAdmin &&
    contestEnded.value &&
    contest.value.frozen &&
    tableData.value?.frozen &&
    !unfreezeDetected.value
  )
)

function formatDurationMs(diffMs: number): string {
  const totalSec = Math.max(0, Math.ceil(diffMs / 1000))
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  const mm = minutes.toString().padStart(2, '0')
  const ss = seconds.toString().padStart(2, '0')
  return `${hours}:${mm}:${ss}`
}

const preStartCountdown = computed(() => {
  if (!contest.value) return '--:--:--'
  const diff = dayjs(contest.value.startAt).valueOf() - nowMs.value
  return formatDurationMs(diff)
})

const remainingContestTime = computed(() => {
  if (!contest.value) return ''
  const diff = dayjs(contest.value.endAt).valueOf() - nowMs.value
  if (diff <= 0) return '終了'
  return formatDurationMs(diff)
})

const startDelayedNotice = computed(() =>
  startRetryCount.value >= 5 || emptyProblemsRetryCount.value >= 5
)

function persistSettings() {
  if (!contestName.value) return
  const ok = saveProjectionSettings(contestName.value, {
    excludeOpen: settings.excludeOpen,
    teamOnly: settings.teamOnly,
    autoRefresh: settings.autoRefresh,
    autoScroll: settings.autoScroll
  })
  if (!ok) {
    storageAvailable.value = false
  }
}

function revokeAuthorization(message: string) {
  sessionToken += 1
  clearAllTimers()
  authorized.value = false
  contest.value = null
  serverStarted.value = false
  tableData.value = null
  lastFrozenSnapshot.value = null
  pendingPublicData.value = null
  highlightedCells.value = new Map()
  animateMoves.value = false
  unfreezeDetected.value = false
  authError.value = message
}

function recordFreezeSchedule(detail: ContestDetail) {
  if (detail.frozen) {
    hadSeenFrozen.value = true
    return
  }
  if (detail.freezeMinutes && detail.freezeMinutes > 0) {
    const startMs = dayjs(detail.endAt).subtract(detail.freezeMinutes, 'minute').valueOf()
    if (Date.now() < startMs) {
      hadPreFreezeSchedule.value = true
    }
  }
}

function scheduleNextStartCheck() {
  clearStartPollTimer()
  if (!authorized.value || serverStarted.value) return
  const token = sessionToken
  const startMs = contest.value ? dayjs(contest.value.startAt).valueOf() : Infinity
  const pastLocalStart = Date.now() >= startMs
  // 開始時刻到達後は 3 秒間隔で再試行し、長引いたら 10 秒間隔へ延ばす。
  // PC 時計が遅れている場合も 10 秒間隔で確認して追いつけるようにする。
  const delay = pastLocalStart
    ? (startRetryCount.value >= 5 ? 10000 : 3000)
    : 10000
  startPollTimer = window.setTimeout(() => {
    if (token !== sessionToken) return
    checkServerStartAndProceed()
  }, delay)
}

function scheduleNextStandingsRefresh() {
  clearRefreshTimer()
  if (!authorized.value || !serverStarted.value || unfreezeDetected.value) return
  if (!settings.autoRefresh && (tableData.value?.problems.length ?? 0) > 0) return

  const token = sessionToken
  const waitingProblems = (tableData.value?.problems.length ?? 0) === 0
  const delay = waitingProblems
    ? (emptyProblemsRetryCount.value >= 5 ? 10000 : 3000)
    : 5000

  refreshTimer = window.setTimeout(() => {
    if (token !== sessionToken) return
    fetchStandingsCycle()
  }, delay)
}

function syncAutoScrollTimer() {
  clearScrollTimer()
  if (
    !authorized.value ||
    !serverStarted.value ||
    unfreezeDetected.value ||
    !settings.autoScroll ||
    !tableData.value
  ) {
    return
  }
  scrollTimer = window.setInterval(() => {
    tableRef.value?.advanceAutoScroll()
  }, 4000)
}

function setTemporaryHighlights(next: Map<string, ProjectionCellHighlight>) {
  clearHighlightTimer()
  highlightedCells.value = next
  if (next.size === 0) return
  highlightTimer = window.setTimeout(() => {
    highlightedCells.value = new Map()
  }, 4000)
}

async function checkServerStartAndProceed() {
  if (!authorized.value || !contestName.value) return
  const slug = contestName.value
  const token = sessionToken

  try {
    const [detail, list] = await Promise.all([
      contestsRepo.get(slug),
      contestsRepo.list()
    ])
    if (token !== sessionToken || contestName.value !== slug) return
    if (!userStore.user || detail.slug !== slug || detail.isAdmin !== true) {
      revokeAuthorization('管理者権限を確認できないため投影を停止しました。')
      return
    }
    contest.value = detail
    recordFreezeSchedule(detail)

    const status = checkContestStartedOnServer(list, slug)
    startCheckError.value = null
    if (status === 'started') {
      serverStarted.value = true
      startRetryCount.value = 0
      clearStartPollTimer()
      canAnimateNextUpdate = false
      await fetchStandingsCycle()
    } else {
      if (Date.now() >= dayjs(detail.startAt).valueOf()) {
        startRetryCount.value += 1
      }
      scheduleNextStartCheck()
    }
  } catch (e) {
    if (token !== sessionToken) return
    const code = getErrorStatus(e)
    if (code === 401 || code === 403 || !userStore.user) {
      revokeAuthorization('認証または管理者権限が失われたため投影を停止しました。')
      return
    }
    startCheckError.value = getErrorMessage(e, '開始状態の確認に失敗しました。再試行しています。')
    startRetryCount.value += 1
    scheduleNextStartCheck()
  }
}

async function fetchStandingsCycle() {
  if (!authorized.value || !serverStarted.value || !contestName.value || unfreezeDetected.value) {
    return
  }
  if (isFetching.value) return

  const slug = contestName.value
  const token = sessionToken
  const seq = ++requestSeq
  const filterSnapshot = {
    excludeOpen: settings.excludeOpen,
    teamOnly: settings.teamOnly
  }
  const filterKey = JSON.stringify(filterSnapshot)

  isFetching.value = true
  try {
    const [detail, standingData] = await Promise.all([
      contestsRepo.get(slug),
      contestsRepo.standings(slug, {
        excludeOpen: filterSnapshot.excludeOpen,
        teamOnly: filterSnapshot.teamOnly,
        // 投影ページは常に frozenView: true を明示する
        frozenView: true
      })
    ])

    // 離脱・別コンテスト遷移・条件変更後の遅延応答は破棄する
    if (
      token !== sessionToken ||
      contestName.value !== slug ||
      seq !== requestSeq ||
      filterKey !== currentFilterKey.value
    ) {
      return
    }

    if (!userStore.user || detail.slug !== slug || detail.isAdmin !== true) {
      revokeAuthorization('管理者権限を確認できないため投影を停止しました。')
      return
    }

    contest.value = detail
    recordFreezeSchedule(detail)

    const updatedAt = dayjs().format('HH:mm:ss')

    // 開始直後に problems が空の間は表を出さず再試行する
    if (standingData.problems.length === 0) {
      emptyProblemsRetryCount.value += 1
      fetchError.value = null
      canAnimateNextUpdate = false
      scheduleNextStandingsRefresh()
      return
    }
    emptyProblemsRetryCount.value = 0

    const built = buildProjectionTableData({
      standingData,
      mode: detail.standingsMode,
      tasks: detail.tasks
    })

    if (built.frozen) {
      hadSeenFrozen.value = true
      lastFrozenSnapshot.value = {
        filterKey,
        data: built,
        updatedAt
      }
    } else {
      // 投影途中の凍結解除保護: 一度凍結を確認したか、把握済みの凍結予定をまたいで解除された場合は公開版を描画しない
      const isAfterFreezeStart = freezeAtMs.value !== null && Date.now() >= freezeAtMs.value
      const crossedFreeze = hadSeenFrozen.value || (hadPreFreezeSchedule.value && isAfterFreezeStart)
      if (crossedFreeze && !allowPublicAfterUnfreeze.value) {
        unfreezeDetected.value = true
        clearRefreshTimer()
        clearScrollTimer()
        clearHighlightTimer()
        highlightedCells.value = new Map()
        animateMoves.value = false
        canAnimateNextUpdate = false
        fetchError.value = null
        pendingPublicData.value = {
          filterKey,
          data: built,
          updatedAt
        }
        if (lastFrozenSnapshot.value && lastFrozenSnapshot.value.filterKey === filterKey) {
          tableData.value = lastFrozenSnapshot.value.data
          lastUpdatedAt.value = lastFrozenSnapshot.value.updatedAt
        } else {
          // 安全に維持できる同一条件の凍結表がない場合は待機画面にする
          tableData.value = null
        }
        return
      }
    }

    // 連続する正常な更新間でのみ行移動アニメーションとセル強調を行う
    const shouldAnimate =
      canAnimateNextUpdate &&
      tableData.value !== null &&
      tableData.value.frozen === built.frozen

    if (shouldAnimate && tableData.value) {
      animateMoves.value = true
      const diff = detectProjectionHighlights({
        prevProblems: tableData.value.problems,
        prevRows: tableData.value.rows,
        nextProblems: built.problems,
        nextRows: built.rows,
        mode: detail.standingsMode
      })
      setTemporaryHighlights(diff)
    } else {
      animateMoves.value = false
      setTemporaryHighlights(new Map())
    }

    tableData.value = built
    lastUpdatedAt.value = updatedAt
    fetchError.value = null
    canAnimateNextUpdate = true
    syncAutoScrollTimer()
    scheduleNextStandingsRefresh()
  } catch (e) {
    if (token !== sessionToken || seq !== requestSeq) return
    const code = getErrorStatus(e)
    if (code === 401 || code === 403 || !userStore.user) {
      revokeAuthorization('認証または管理者権限が失われたため投影を停止しました。')
      return
    }
    // 通信失敗時は同じ条件の直近の正常表示と最終更新時刻を維持し、復旧直後は演出を抑止する
    fetchError.value = getErrorMessage(e, '更新に失敗しました。自動で再試行します。')
    canAnimateNextUpdate = false
    scheduleNextStandingsRefresh()
  } finally {
    if (token === sessionToken && seq === requestSeq) {
      isFetching.value = false
    }
  }
}

async function revealPublicStandings() {
  if (!authorized.value || !unfreezeDetected.value) return
  allowPublicAfterUnfreeze.value = true
  unfreezeDetected.value = false
  animateMoves.value = false
  canAnimateNextUpdate = false
  setTemporaryHighlights(new Map())

  const pending = pendingPublicData.value
  pendingPublicData.value = null
  if (pending && pending.filterKey === currentFilterKey.value) {
    tableData.value = pending.data
    lastUpdatedAt.value = pending.updatedAt
    fetchError.value = null
    canAnimateNextUpdate = true
    syncAutoScrollTimer()
    scheduleNextStandingsRefresh()
  } else {
    await fetchStandingsCycle()
  }
}

async function initializeForContest(slug: string | undefined) {
  sessionToken += 1
  requestSeq += 1
  const token = sessionToken

  clearAllTimers()
  checkingAuth.value = true
  authorized.value = false
  authError.value = null
  contest.value = null
  serverStarted.value = false
  startRetryCount.value = 0
  startCheckError.value = null
  emptyProblemsRetryCount.value = 0
  startTriggeredAtZero = false
  tableData.value = null
  lastUpdatedAt.value = null
  fetchError.value = null
  isFetching.value = false
  animateMoves.value = false
  highlightedCells.value = new Map()
  hadSeenFrozen.value = false
  hadPreFreezeSchedule.value = false
  unfreezeDetected.value = false
  allowPublicAfterUnfreeze.value = false
  lastFrozenSnapshot.value = null
  pendingPublicData.value = null
  canAnimateNextUpdate = false
  showSettings.value = false
  showHelp.value = false

  if (!slug) {
    checkingAuth.value = false
    authError.value = 'コンテストが指定されていません。'
    return
  }

  // 初回取得前にコンテストごとの設定を localStorage から復元する
  const loaded = loadProjectionSettings(slug)
  storageAvailable.value = loaded.available
  settings.excludeOpen = loaded.settings.excludeOpen
  settings.teamOnly = loaded.settings.teamOnly
  settings.autoRefresh = loaded.settings.autoRefresh
  settings.autoScroll = loaded.settings.autoScroll

  try {
    await userStore.fetchUser()
    if (token !== sessionToken) return
    if (!userStore.user) {
      authError.value = 'ログインが必要です。'
      return
    }

    const detail = await contestsRepo.get(slug)
    if (token !== sessionToken || contestName.value !== slug) return
    if (detail.slug !== slug || detail.isAdmin !== true) {
      authError.value = '投影用順位表は対象コンテストの管理者またはサイト管理者のみ利用できます。'
      return
    }

    contest.value = detail
    authorized.value = true
    recordFreezeSchedule(detail)

    clockTimer = window.setInterval(() => {
      nowMs.value = Date.now()
      if (
        authorized.value &&
        !serverStarted.value &&
        contest.value &&
        !startTriggeredAtZero &&
        nowMs.value >= dayjs(contest.value.startAt).valueOf()
      ) {
        startTriggeredAtZero = true
        checkServerStartAndProceed()
      }
    }, 1000)

    await checkServerStartAndProceed()
  } catch (e) {
    if (token !== sessionToken) return
    const code = getErrorStatus(e)
    if (code === 401 || code === 403) {
      authError.value = '投影用順位表を閲覧する権限がありません。'
    } else {
      authError.value = getErrorMessage(e, 'コンテスト情報の確認に失敗しました。')
    }
  } finally {
    if (token === sessionToken) {
      checkingAuth.value = false
    }
  }
}

watch(
  contestName,
  (slug) => {
    initializeForContest(slug)
  },
  { immediate: true }
)

watch(
  () => userStore.user,
  (u) => {
    if (!u && authorized.value) {
      revokeAuthorization('ログアウトされたため投影を停止しました。')
    }
  }
)

watch(
  () => [settings.excludeOpen, settings.teamOnly],
  () => {
    persistSettings()
    if (!authorized.value || !serverStarted.value) return
    canAnimateNextUpdate = false
    animateMoves.value = false
    setTemporaryHighlights(new Map())
    if (unfreezeDetected.value) {
      // 凍結解除保護中に絞り込みを変えた場合、同一条件の凍結表がなければ待機画面にする
      if (lastFrozenSnapshot.value?.filterKey === currentFilterKey.value) {
        tableData.value = lastFrozenSnapshot.value.data
        lastUpdatedAt.value = lastFrozenSnapshot.value.updatedAt
      } else {
        tableData.value = null
      }
      return
    }
    requestSeq += 1
    isFetching.value = false
    clearRefreshTimer()
    fetchStandingsCycle()
  }
)

watch(
  () => settings.autoRefresh,
  (enabled) => {
    persistSettings()
    if (!authorized.value || !serverStarted.value || unfreezeDetected.value) return
    if (enabled) {
      scheduleNextStandingsRefresh()
    } else {
      clearRefreshTimer()
    }
  }
)

watch(
  () => settings.autoScroll,
  () => {
    persistSettings()
    syncAutoScrollTimer()
  }
)

function goToResolver() {
  if (!contestName.value || !canGoToResolver.value) return
  sessionToken += 1
  clearAllTimers()
  router.push({
    path: `/contests/${contestName.value}/resolver`,
    query: {
      team_only: String(settings.teamOnly),
      exclude_open: String(settings.excludeOpen)
    }
  })
}

async function toggleFullscreen() {
  if (!import.meta.client) return
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
    } else if (projectionRoot.value) {
      await projectionRoot.value.requestFullscreen()
    }
  } catch {
    // ブラウザ制限で失敗した場合は無視する
  }
}

function onFullscreenChange() {
  isFullscreen.value = Boolean(document.fullscreenElement)
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return target.isContentEditable
}

function onKeyDown(e: KeyboardEvent) {
  if (!authorized.value) return

  // 設定パネルを開いている間やフォーム操作中はショートカットを抑止する
  if (showSettings.value || isEditableElement(e.target)) return

  if (e.code === 'Space' || e.key === ' ') {
    e.preventDefault()
    if (e.repeat || !serverStarted.value || unfreezeDetected.value) return
    settings.autoScroll = !settings.autoScroll
    return
  }

  if (e.key === 'ArrowDown') {
    e.preventDefault()
    tableRef.value?.scrollByOffset(240)
    return
  }

  if (e.key === 'ArrowUp') {
    e.preventDefault()
    tableRef.value?.scrollByOffset(-240)
    return
  }

  if (!e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault()
      if (!e.repeat) toggleFullscreen()
      return
    }
    if (e.key === 'h' || e.key === 'H') {
      e.preventDefault()
      if (!e.repeat) showHelp.value = !showHelp.value
      return
    }
    if (e.key === 's' || e.key === 'S') {
      e.preventDefault()
      if (!e.repeat) showSettings.value = !showSettings.value
    }
  }
}

function cleanup() {
  sessionToken += 1
  requestSeq += 1
  clearAllTimers()
  window.removeEventListener('keydown', onKeyDown)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
  document.addEventListener('fullscreenchange', onFullscreenChange)
  onFullscreenChange()
})

onBeforeRouteLeave(() => {
  cleanup()
})

onBeforeUnmount(() => {
  cleanup()
})
</script>

<template>
  <v-app>
    <v-main class="projection-main">
      <!-- 権限確認中・エラー・権限なし -->
      <v-container
        v-if="checkingAuth || !authorized"
        class="py-10"
        max-width="640"
      >
        <v-card v-if="checkingAuth">
          <v-card-text>
            <v-skeleton-loader type="article" />
          </v-card-text>
        </v-card>
        <v-alert
          v-else
          type="warning"
          variant="tonal"
          title="投影用順位表を表示できません"
          :text="authError || '権限を確認できませんでした。'"
        />
        <div class="mt-4">
          <v-btn
            variant="text"
            prepend-icon="mdi-arrow-left"
            :to="`/contests/${contestName}`"
          >
            コンテストトップへ戻る
          </v-btn>
        </div>
      </v-container>

      <!-- 権限確認済み: 投影ステージ -->
      <div
        v-else-if="contest"
        ref="projectionRoot"
        class="projection-stage"
      >
        <!-- 開始前: コンテスト名と開始までのカウントダウンだけを表示（問題情報は DOM にも出さない） -->
        <template v-if="!serverStarted">
          <div class="projection-prestart">
            <h1 class="projection-prestart__title">
              {{ contest.name }}
            </h1>
            <div class="projection-prestart__label">
              開始まで
            </div>
            <div class="projection-prestart__timer">
              {{ preStartCountdown }}
            </div>
            <v-alert
              v-if="unfreezeAtFormatted"
              type="warning"
              variant="tonal"
              max-width="600"
              class="mt-6"
              icon="mdi-clock-alert-outline"
              :title="`自動凍結解除が設定されています（${unfreezeAtFormatted}）`"
              text="会場での順位表開示を優先する場合は、管理画面から手動解除へ切り替えておくことを推奨します。"
            />
            <div
              v-if="startCheckError || startDelayedNotice"
              class="projection-prestart__retry mt-6"
            >
              <v-alert
                type="info"
                variant="tonal"
                max-width="560"
                :text="startCheckError || 'サーバー側の開始確認を待っています。しばらくしても切り替わらない場合は再試行してください。'"
              />
              <v-btn
                class="mt-3"
                variant="outlined"
                prepend-icon="mdi-refresh"
                @click="checkServerStartAndProceed"
              >
                再試行
              </v-btn>
            </div>
            <div class="projection-prestart__hint mt-8">
              S: 設定 | F: {{ isFullscreen ? '全画面解除' : '全画面' }} | H: ガイド
            </div>
          </div>
        </template>

        <!-- 開始後 -->
        <template v-else>
          <header class="projection-bar">
            <div class="projection-bar__left">
              <span class="projection-bar__title">{{ contest.name }}</span>
              <v-chip
                size="small"
                variant="tonal"
                color="primary"
              >
                {{ contest.standingsMode === 'icpc' ? 'ICPC' : 'AtCoder' }}
              </v-chip>
              <v-chip
                v-if="tableData?.frozen"
                size="small"
                color="warning"
                variant="tonal"
                prepend-icon="mdi-snowflake"
              >
                凍結中
              </v-chip>
            </div>

            <div class="projection-bar__right">
              <span class="projection-bar__countdown">
                残り {{ remainingContestTime }}
              </span>
              <span
                v-if="lastUpdatedAt"
                class="projection-bar__updated"
              >
                更新 {{ lastUpdatedAt }}
              </span>
              <v-chip
                v-if="fetchError"
                size="x-small"
                color="error"
                variant="tonal"
                :title="fetchError"
              >
                更新エラー
              </v-chip>
              <v-chip
                v-if="settings.autoScroll && !unfreezeDetected"
                size="x-small"
                color="secondary"
                variant="tonal"
              >
                自動スクロール
              </v-chip>
              <v-btn
                v-if="canGoToResolver"
                color="primary"
                size="small"
                prepend-icon="mdi-presentation-play"
                @click="goToResolver"
              >
                順位表開示へ
              </v-btn>
              <v-btn
                icon="mdi-cog-outline"
                size="small"
                variant="text"
                aria-label="投影設定を開く"
                @click="showSettings = true"
              />
            </div>
          </header>

          <!-- 投影途中の凍結解除保護バナー -->
          <div
            v-if="unfreezeDetected"
            class="projection-unfreeze-banner"
          >
            <div>
              <strong>凍結が解除されました。</strong>
              公開版は自動では切り替えていません。解除後は新規に順位表開示（Resolver）を開始できません。
            </div>
            <v-btn
              color="primary"
              size="small"
              variant="flat"
              @click="revealPublicStandings"
            >
              公開済みの順位表を表示
            </v-btn>
          </div>

          <!-- 開始直後の問題一覧待機 / 凍結解除保護で維持できる凍結表がない場合 -->
          <div
            v-if="!tableData"
            class="projection-waiting"
          >
            <template v-if="unfreezeDetected">
              <v-icon
                icon="mdi-snowflake-off"
                size="48"
                color="warning"
                class="mb-3"
              />
              <div class="text-h6 mb-2">
                凍結が解除されました
              </div>
              <p class="text-body-2 text-medium-emphasis mb-4">
                現在の絞り込み条件で安全に維持できる凍結表がないため、表示を待機しています。
              </p>
              <v-btn
                color="primary"
                @click="revealPublicStandings"
              >
                公開済みの順位表を表示
              </v-btn>
            </template>
            <template v-else>
              <v-progress-circular
                indeterminate
                color="primary"
                class="mb-4"
              />
              <div class="text-body-1 mb-2">
                順位表を読み込んでいます…
              </div>
              <template v-if="startDelayedNotice || fetchError">
                <p class="text-body-2 text-medium-emphasis mb-3">
                  {{ fetchError || '開始直後の順位表準備を待っています。しばらくしても表示されない場合は再試行してください。' }}
                </p>
                <v-btn
                  variant="outlined"
                  prepend-icon="mdi-refresh"
                  @click="fetchStandingsCycle"
                >
                  再試行
                </v-btn>
              </template>
            </template>
          </div>

          <!-- 投影用順位表 -->
          <ContestsStandingsResolverTable
            v-else
            ref="tableRef"
            view-mode="projection"
            :mode="contest.standingsMode"
            :problems="tableData.problems"
            :solved-counts="tableData.solvedCounts"
            :rows="tableData.rows"
            :highlighted-cells="highlightedCells"
            :animate-moves="animateMoves"
          />
        </template>

        <!-- 設定オーバーレイ（S で開閉、投影中も変更可能） -->
        <div
          v-if="showSettings"
          class="projection-overlay"
        >
          <v-card
            elevation="8"
            max-width="480"
            class="w-100"
          >
            <v-card-title class="d-flex align-center justify-space-between">
              <span>投影設定</span>
              <v-btn
                icon="mdi-close"
                size="small"
                variant="text"
                aria-label="設定を閉じる"
                @click="showSettings = false"
              />
            </v-card-title>
            <v-card-text>
              <v-alert
                v-if="unfreezeAtFormatted"
                type="warning"
                variant="tonal"
                density="compact"
                class="mb-4"
                :text="`自動凍結解除が設定されています（${unfreezeAtFormatted}）。会場開示を優先する場合は手動解除を推奨します。`"
              />
              <v-alert
                v-if="!storageAvailable"
                type="info"
                variant="tonal"
                density="compact"
                class="mb-4"
                text="ブラウザの設定保存が利用できないため、このタブ内のみ反映されます。"
              />
              <v-switch
                v-model="settings.excludeOpen"
                label="オープン参加を非表示"
                color="primary"
                density="compact"
                hide-details
              />
              <v-switch
                v-model="settings.teamOnly"
                label="チーム参加のみ表示"
                color="primary"
                density="compact"
                hide-details
              />
              <v-divider class="my-3" />
              <v-switch
                v-model="settings.autoRefresh"
                label="自動更新（5秒間隔）"
                color="primary"
                density="compact"
                hide-details
              />
              <v-switch
                v-model="settings.autoScroll"
                label="自動スクロール"
                color="primary"
                density="compact"
                hide-details
              />
              <div class="d-flex flex-wrap justify-space-between align-center ga-2 mt-4">
                <v-btn
                  variant="outlined"
                  size="small"
                  prepend-icon="mdi-refresh"
                  :disabled="!serverStarted || unfreezeDetected || isFetching"
                  @click="fetchStandingsCycle"
                >
                  今すぐ更新
                </v-btn>
                <div class="d-flex ga-2">
                  <v-btn
                    variant="outlined"
                    size="small"
                    :prepend-icon="isFullscreen ? 'mdi-fullscreen-exit' : 'mdi-fullscreen'"
                    @click="toggleFullscreen"
                  >
                    {{ isFullscreen ? '全画面解除' : '全画面' }}
                  </v-btn>
                  <v-btn
                    color="primary"
                    size="small"
                    @click="showSettings = false"
                  >
                    閉じる
                  </v-btn>
                </div>
              </div>
            </v-card-text>
          </v-card>
        </div>

        <!-- 操作ガイドオーバーレイ（H で開閉） -->
        <div
          v-if="showHelp"
          class="projection-overlay"
        >
          <v-card
            elevation="8"
            max-width="460"
            class="w-100"
          >
            <v-card-title class="d-flex align-center justify-space-between">
              <span>投影操作ガイド</span>
              <v-btn
                icon="mdi-close"
                size="small"
                variant="text"
                aria-label="ガイドを閉じる"
                @click="showHelp = false"
              />
            </v-card-title>
            <v-card-text>
              <v-table density="compact">
                <tbody>
                  <tr>
                    <td><kbd>S</kbd></td>
                    <td>投影設定を開く / 閉じる</td>
                  </tr>
                  <tr>
                    <td><kbd>Space</kbd></td>
                    <td>自動スクロールを停止 / 再開</td>
                  </tr>
                  <tr>
                    <td><kbd>↑</kbd> / <kbd>↓</kbd></td>
                    <td>手動で上下スクロール</td>
                  </tr>
                  <tr>
                    <td><kbd>F</kbd></td>
                    <td>全画面表示を切り替える</td>
                  </tr>
                  <tr>
                    <td><kbd>Esc</kbd></td>
                    <td>全画面表示を解除する</td>
                  </tr>
                  <tr>
                    <td><kbd>H</kbd></td>
                    <td>この操作ガイドを表示 / 非表示</td>
                  </tr>
                </tbody>
              </v-table>
            </v-card-text>
          </v-card>
        </div>
      </div>
    </v-main>
  </v-app>
</template>

<style scoped lang="scss">
.projection-main {
  background: rgb(var(--v-theme-background));
}

.projection-stage {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100%;
  background: rgb(var(--v-theme-background));
  position: relative;
  overflow: hidden;
}

.projection-prestart {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px;
  text-align: center;

  &__title {
    font-size: clamp(1.8rem, 4vw, 3.2rem);
    font-weight: 800;
    margin-bottom: 24px;
  }

  &__label {
    font-size: 1.25rem;
    color: var(--mofe-muted);
    margin-bottom: 8px;
  }

  &__timer {
    font-size: clamp(3rem, 9vw, 6.5rem);
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.04em;
    color: rgb(var(--v-theme-primary));
    line-height: 1.1;
  }

  &__retry {
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  &__hint {
    font-size: 0.9rem;
    color: var(--mofe-muted);
  }
}

.projection-bar {
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  padding: 10px 20px;
  border-bottom: 1px solid var(--mofe-line);
  background: rgb(var(--v-theme-surface));

  &__left,
  &__right {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  &__title {
    font-size: 1.25rem;
    font-weight: 800;
  }

  &__countdown {
    font-size: 1.15rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  &__updated {
    font-size: 0.85rem;
    color: var(--mofe-muted);
    font-variant-numeric: tabular-nums;
  }
}

.projection-unfreeze-banner {
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 20px;
  background: rgba(var(--v-theme-warning), 0.18);
  border-bottom: 1px solid rgb(var(--v-theme-warning));
  font-size: 0.95rem;
}

.projection-waiting {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px;
  text-align: center;
}

.projection-overlay {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.45);

  kbd {
    display: inline-block;
    padding: 2px 6px;
    border: 1px solid var(--mofe-line-strong);
    border-radius: 4px;
    background: var(--mofe-code-bg);
    color: var(--mofe-code-fg);
    font-size: 0.85em;
    font-family: monospace;
  }
}
</style>
