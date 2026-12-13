<script lang="ts" setup>
import type { LocationQueryValue } from 'vue-router'
import type { ContestDetail } from '~/types/contest'
import type { ActiveReveal } from '~/components/contests/standings/ResolverTable.vue'
import { useUserStore } from '~/store/user'
import { contestsApi } from '~/utils/apis'
import {
  applyStepToRowOnly,
  buildResolverPlan,
  cloneResolverRows,
  findNextTarget,
  loadResolverProgress,
  replayResolverRows,
  saveResolverProgress,
  sortAndRankResolverRows,
  type ResolverPlan,
  type ResolverRow,
  type SavedResolverProgress
} from '~/utils/standingsResolver'

definePageMeta({
  layout: false,
  middleware: ['authenticated']
})

const route = useRoute()
const dayjs = useDayjs()
const userStore = useUserStore()
const contestsRepo = contestsApi()

const contestName = computed(() => {
  const p = route.params.contestName
  return Array.isArray(p) ? p[0] : p
})

function parseExplicitBooleanQuery(
  val: LocationQueryValue | LocationQueryValue[] | undefined
): boolean | null {
  const first = Array.isArray(val) ? val[0] : val
  if (first === 'true') return true
  if (first === 'false') return false
  return null
}

const contest = ref<ContestDetail | null>(null)
const initialLoading = ref(true)
const initialError = ref<string | null>(null)

useHead(() => ({
  title: contest.value ? `順位表開示 - ${contest.value.name}` : '順位表開示'
}))

// 準備画面の絞り込み条件（投影からの引き継ぎがあれば上書きし、直接開いた場合は両方 OFF）
const teamOnly = ref(parseExplicitBooleanQuery(route.query.team_only) ?? false)
const excludeOpen = ref(parseExplicitBooleanQuery(route.query.exclude_open) ?? false)

const loadingStandings = ref(false)
const loadError = ref<string | null>(null)
const atcoderJudgingWarning = ref<string | null>(null)
const storageAvailable = ref(true)
const savedRecord = ref<SavedResolverProgress | null>(null)
const resumeDisabledReason = ref<string | null>(null)

const phase = ref<'setup' | 'ready' | 'projecting'>('setup')
const plan = ref<ResolverPlan | null>(null)
const rows = ref<ResolverRow[]>([])
const currentStep = ref(0)
const isAnimating = ref(false)
const activeReveal = ref<ActiveReveal | null>(null)
const showHelp = ref(false)
const isFullscreen = ref(false)

const projectionRoot = ref<HTMLElement | null>(null)
const tableRef = ref<{ focusTable: () => void, scrollFocusCellIntoView: () => Promise<void> } | null>(null)

let sessionToken = 0
let projectionInputUnlockAt = 0
let advanceKeyHeld = false

const timers: number[] = []
function clearTimers() {
  while (timers.length > 0) {
    const id = timers.pop()
    if (id !== undefined) window.clearTimeout(id)
  }
}

const currentUserName = computed(() => userStore.user?.name ?? null)

function checkEligibility(detail: ContestDetail | null, expectedSlug?: string): string | null {
  if (!userStore.user) {
    return 'ログインが必要です。'
  }
  if (!detail) {
    return 'コンテスト情報を取得できませんでした。'
  }
  if (expectedSlug && detail.slug !== expectedSlug) {
    return '対象コンテストの情報を確認できませんでした。'
  }
  if (detail.isAdmin !== true) {
    return '順位表開示は対象コンテストの管理者またはサイト管理者のみ実行できます。'
  }
  if (!dayjs(detail.endAt).isBefore(dayjs())) {
    return 'コンテスト終了後にのみ順位表開示を開始できます。'
  }
  if (!detail.frozen) {
    return '順位表が凍結中のコンテストのみ開示できます。'
  }
  return null
}

const eligibilityError = computed(() => checkEligibility(contest.value, contestName.value))

const unfreezeAtFormatted = computed(() => {
  if (!contest.value?.unfreezeAt) return null
  return dayjs(contest.value.unfreezeAt).format('YYYY/MM/DD HH:mm')
})

const canResume = computed(() => {
  if (!plan.value || !savedRecord.value || !storageAvailable.value) return false
  return (
    savedRecord.value.teamOnly === teamOnly.value &&
    savedRecord.value.excludeOpen === excludeOpen.value &&
    savedRecord.value.hash === plan.value.inputHash &&
    savedRecord.value.step > 0 &&
    savedRecord.value.step <= plan.value.steps.length
  )
})

const activeTarget = computed(() => {
  if (!plan.value || isAnimating.value) return null
  return findNextTarget(rows.value, plan.value.problems)
})

const remainingTotal = computed(() =>
  plan.value ? Math.max(0, plan.value.steps.length - currentStep.value) : 0
)

const isFinished = computed(() =>
  plan.value != null && currentStep.value >= plan.value.steps.length
)

function refreshSavedProgress() {
  if (!contestName.value || !currentUserName.value) {
    savedRecord.value = null
    return
  }
  const loaded = loadResolverProgress(contestName.value, currentUserName.value)
  storageAvailable.value = loaded.available
  savedRecord.value = loaded.record
}

function persistProgress(step: number) {
  if (!plan.value || !contestName.value || !currentUserName.value || !storageAvailable.value) return
  const ok = saveResolverProgress(contestName.value, currentUserName.value, {
    teamOnly: teamOnly.value,
    excludeOpen: excludeOpen.value,
    step,
    hash: plan.value.inputHash
  })
  if (!ok) {
    storageAvailable.value = false
  } else {
    savedRecord.value = {
      teamOnly: teamOnly.value,
      excludeOpen: excludeOpen.value,
      step,
      hash: plan.value.inputHash
    }
  }
}

async function fetchContestDetail(slug: string | undefined) {
  sessionToken += 1
  const token = sessionToken
  clearTimers()
  isAnimating.value = false
  activeReveal.value = null
  showHelp.value = false
  phase.value = 'setup'
  plan.value = null
  rows.value = []
  currentStep.value = 0
  loadError.value = null
  atcoderJudgingWarning.value = null
  resumeDisabledReason.value = null
  contest.value = null

  // 投影から明示的に渡された絞り込み条件があれば初期値を上書きする
  teamOnly.value = parseExplicitBooleanQuery(route.query.team_only) ?? false
  excludeOpen.value = parseExplicitBooleanQuery(route.query.exclude_open) ?? false

  if (!slug) {
    initialLoading.value = false
    initialError.value = 'コンテストが指定されていません。'
    return
  }

  initialLoading.value = true
  initialError.value = null
  try {
    await userStore.fetchUser()
    if (token !== sessionToken) return
    const detail = await contestsRepo.get(slug)
    if (token !== sessionToken || contestName.value !== slug) return
    contest.value = detail
    refreshSavedProgress()
  } catch (e) {
    if (token !== sessionToken) return
    initialError.value = getErrorMessage(e, 'コンテスト情報の取得に失敗しました。')
  } finally {
    if (token === sessionToken) {
      initialLoading.value = false
    }
  }
}

watch(
  contestName,
  (slug) => {
    fetchContestDetail(slug)
  },
  { immediate: true }
)

watch(
  () => userStore.user,
  (u) => {
    if (!u) {
      sessionToken += 1
      clearTimers()
      isAnimating.value = false
      activeReveal.value = null
      phase.value = 'setup'
      plan.value = null
      rows.value = []
      contest.value = null
      initialError.value = 'ログアウトされたため順位表開示を停止しました。'
    }
  }
)

// 絞り込み条件を変えたら、ready 状態の読み込み済みデータを破棄して再読み込みを促す
watch([teamOnly, excludeOpen], () => {
  if (phase.value === 'ready') {
    plan.value = null
    atcoderJudgingWarning.value = null
    resumeDisabledReason.value = null
    phase.value = 'setup'
  }
})

/**
 * 読み込みボタンのハンドラ。setup 時の自動取得や useAsyncData は使わず、ここで直接取得・検証する。
 */
async function loadStandings() {
  if (!contestName.value || loadingStandings.value) return
  const slug = contestName.value
  const token = sessionToken
  loadingStandings.value = true
  loadError.value = null
  atcoderJudgingWarning.value = null
  resumeDisabledReason.value = null
  plan.value = null

  try {
    const detail = await contestsRepo.get(slug)
    if (token !== sessionToken || contestName.value !== slug) return
    contest.value = detail
    const blocked = checkEligibility(detail, slug)
    if (blocked) {
      loadError.value = blocked
      return
    }

    const queryBase = {
      teamOnly: teamOnly.value,
      excludeOpen: excludeOpen.value
    }
    const [frozenData, finalData] = await Promise.all([
      contestsRepo.standings(slug, { ...queryBase, frozenView: true }),
      contestsRepo.standings(slug, queryBase)
    ])
    if (token !== sessionToken || contestName.value !== slug) return

    const built = buildResolverPlan({
      mode: detail.standingsMode,
      penaltyTime: detail.penaltyTime,
      tasks: detail.tasks,
      frozenData,
      finalData
    })
    if (!built.ok) {
      loadError.value = built.error
      return
    }

    if (detail.standingsMode === 'atcoder') {
      try {
        const subRes = await contestsRepo.allSubmissions(slug, {
          count: 1,
          filter: {
            task: [],
            user: '',
            status: ['WJ', 'WR', 'CP', 'WIP'],
            lang: []
          }
        })
        if (token !== sessionToken || contestName.value !== slug) return
        const inProgressCount = subRes.meta?.pagination?.totalCount ?? subRes.data.length
        if (inProgressCount > 0 || subRes.data.length > 0) {
          atcoderJudgingWarning.value =
            'ジャッジ中（WJ / WR / CP / WIP）の提出が見つかりました（順位表対象外の提出を含む場合があります）。ジャッジ完了を運営で確認してから開始してください。'
        }
      } catch {
        if (token !== sessionToken || contestName.value !== slug) return
        atcoderJudgingWarning.value =
          'ジャッジ中の提出の有無を確認できませんでした。ジャッジ完了を運営で確認してから開始してください。'
      }
    }

    plan.value = built.plan
    refreshSavedProgress()

    if (storageAvailable.value && savedRecord.value) {
      if (
        savedRecord.value.teamOnly !== teamOnly.value ||
        savedRecord.value.excludeOpen !== excludeOpen.value
      ) {
        resumeDisabledReason.value =
          '前回の絞り込み条件と異なるため、続きからは再開できません。'
      } else if (savedRecord.value.hash !== built.plan.inputHash) {
        resumeDisabledReason.value =
          '順位表データが前回から変化しているため、続きからは再開できません。'
      } else if (
        savedRecord.value.step <= 0 ||
        savedRecord.value.step > built.plan.steps.length
      ) {
        resumeDisabledReason.value =
          '保存されていた手数が無効なため、続きからは再開できません。'
      }
    }

    // 警告や前回記録がある場合は確認・選択画面（ready）に留め、それ以外はそのまま投影待機へ入る
    if (atcoderJudgingWarning.value || savedRecord.value || !storageAvailable.value) {
      phase.value = 'ready'
    } else {
      await startProjection(0)
    }
  } catch (e) {
    if (token !== sessionToken) return
    loadError.value = getErrorMessage(e, '順位表の読み込みに失敗しました。再取得してください。')
  } finally {
    if (token === sessionToken) {
      loadingStandings.value = false
    }
  }
}

async function startProjection(initialStep: number) {
  if (!plan.value) return
  clearTimers()
  isAnimating.value = false
  activeReveal.value = null
  showHelp.value = false

  // 準備画面や投影画面からの Space 長押し・入力持ち越しで 1 手目が誤って開かないようにする
  projectionInputUnlockAt = performance.now() + 300

  const step = Math.max(0, Math.min(initialStep, plan.value.steps.length))
  currentStep.value = step
  rows.value =
    step === 0
      ? cloneResolverRows(plan.value.initialRows)
      : replayResolverRows(plan.value, step)
  phase.value = 'projecting'
  persistProgress(step)

  await nextTick()
  tableRef.value?.focusTable()
  await tableRef.value?.scrollFocusCellIntoView()
}

function stepForward() {
  if (!plan.value || isAnimating.value) return
  if (currentStep.value >= plan.value.steps.length) return

  const step = plan.value.steps[currentStep.value]!
  isAnimating.value = true
  currentStep.value += 1
  persistProgress(currentStep.value)

  applyStepToRowOnly(rows.value, step, plan.value.mode, plan.value.penaltyTime)
  activeReveal.value = {
    rowKey: step.rowKey,
    problemSlug: step.problemSlug,
    verdict: step.verdict,
    scoreDelta: step.scoreDelta
  }

  const sortTimer = window.setTimeout(() => {
    sortAndRankResolverRows(rows.value)
  }, 650)
  timers.push(sortTimer)

  const finishDelay = step.verdict === 'no' ? 900 : 1850
  const doneTimer = window.setTimeout(() => {
    activeReveal.value = null
    isAnimating.value = false
  }, finishDelay)
  timers.push(doneTimer)
}

function stepBackward() {
  if (!plan.value) return
  clearTimers()
  activeReveal.value = null
  isAnimating.value = false
  if (currentStep.value <= 0) return

  currentStep.value -= 1
  rows.value = replayResolverRows(plan.value, currentStep.value)
  persistProgress(currentStep.value)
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

function isAdvanceKey(e: KeyboardEvent): boolean {
  return e.code === 'Space' || e.key === ' ' || e.key === 'ArrowRight'
}

function onKeyDown(e: KeyboardEvent) {
  if (isAdvanceKey(e)) {
    if (phase.value !== 'projecting') {
      advanceKeyHeld = true
      return
    }
    e.preventDefault()
    if (
      e.repeat ||
      advanceKeyHeld ||
      isAnimating.value ||
      performance.now() < projectionInputUnlockAt
    ) {
      return
    }
    advanceKeyHeld = true
    stepForward()
    return
  }

  if (phase.value !== 'projecting') return

  if (e.key === 'ArrowLeft') {
    e.preventDefault()
    if (e.repeat) return
    stepBackward()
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
    }
  }
}

function onKeyUp(e: KeyboardEvent) {
  if (isAdvanceKey(e)) {
    advanceKeyHeld = false
  }
}

function returnToSetup() {
  clearTimers()
  isAnimating.value = false
  activeReveal.value = null
  showHelp.value = false
  plan.value = null
  rows.value = []
  currentStep.value = 0
  atcoderJudgingWarning.value = null
  resumeDisabledReason.value = null
  phase.value = 'setup'
  refreshSavedProgress()
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  document.addEventListener('fullscreenchange', onFullscreenChange)
  onFullscreenChange()
})

function cleanup() {
  sessionToken += 1
  clearTimers()
  isAnimating.value = false
  activeReveal.value = null
  advanceKeyHeld = false
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
}

onBeforeRouteLeave(() => {
  cleanup()
})

onBeforeUnmount(() => {
  cleanup()
})
</script>

<template>
  <v-app>
    <v-main class="resolver-main">
      <!-- 準備・確認画面 -->
      <v-container
        v-if="phase !== 'projecting'"
        class="resolver-setup py-8"
        max-width="760"
      >
        <div class="d-flex align-center justify-space-between mb-4">
          <h1 class="text-h5 font-weight-bold">
            順位表開示（Resolver）
          </h1>
          <v-btn
            variant="text"
            prepend-icon="mdi-arrow-left"
            :to="`/contests/${contestName}`"
          >
            コンテストトップへ戻る
          </v-btn>
        </div>

        <v-card v-if="initialLoading">
          <v-card-text>
            <v-skeleton-loader type="article, actions" />
          </v-card-text>
        </v-card>

        <v-alert
          v-else-if="initialError"
          type="error"
          variant="tonal"
          title="コンテスト情報を取得できませんでした"
          :text="initialError"
        />

        <v-alert
          v-else-if="eligibilityError"
          type="warning"
          variant="tonal"
          title="順位表開示を開始できません"
          :text="eligibilityError"
        />

        <v-card
          v-else-if="contest"
          variant="outlined"
        >
          <v-card-title>{{ contest.name }}</v-card-title>
          <v-card-subtitle>
            形式：{{ contest.standingsMode === 'icpc' ? 'ICPC' : 'AtCoder' }}
            / ペナルティ：{{ contest.penaltyTime }} 秒
          </v-card-subtitle>
          <v-card-text>
            <v-alert
              v-if="unfreezeAtFormatted"
              type="warning"
              variant="tonal"
              class="mb-4"
              icon="mdi-clock-alert-outline"
              :title="`自動凍結解除が設定されています（${unfreezeAtFormatted}）`"
              text="この時刻になると、投影の途中でも一般参加者向けの順位表が自動的に公開されます。"
            />

            <v-alert
              type="info"
              variant="tonal"
              class="mb-4"
              icon="mdi-information-outline"
              title="読み込み前の確認"
              text="すべての提出のジャッジ・再ジャッジが完了していることを確認してから「読み込む」を押してください。開示の進行はこのタブだけに反映され、一般向けの順位表や凍結設定は変更されません。なお、投影画面から移動すると全画面表示は解除されるため、開始後に F キーで再度全画面にしてください。"
            />

            <div class="mb-4">
              <div class="text-subtitle-2 mb-1">
                対象フィルタ（開始後は変更できません）
              </div>
              <v-checkbox
                v-model="teamOnly"
                label="チームのみ"
                color="primary"
                density="compact"
                hide-details
              />
              <v-checkbox
                v-model="excludeOpen"
                label="オープン参加を除外"
                color="primary"
                density="compact"
                hide-details
              />
            </div>

            <v-alert
              v-if="!storageAvailable"
              type="info"
              variant="tonal"
              class="mb-4"
              text="ブラウザのセッション保存が利用できないため、途中再開機能は無効になります（開示自体は通常どおり実行できます）。"
            />
            <v-alert
              v-else-if="savedRecord && phase === 'setup'"
              type="info"
              variant="tonal"
              class="mb-4"
              :text="`このタブに前回の進行記録があります（${savedRecord.step} 手目 / チームのみ: ${savedRecord.teamOnly ? 'ON' : 'OFF'} / オープン除外: ${savedRecord.excludeOpen ? 'ON' : 'OFF'}）。「読み込む」で最新データと照合すると続きから再開できます。`"
            />

            <v-alert
              v-if="loadError"
              type="error"
              variant="tonal"
              class="mb-4"
              title="検証に失敗しました"
              :text="loadError"
            />

            <v-alert
              v-if="atcoderJudgingWarning"
              type="warning"
              variant="tonal"
              class="mb-4"
              title="ジャッジ中の提出に関する警告"
              :text="atcoderJudgingWarning"
            />

            <v-alert
              v-if="phase === 'ready' && resumeDisabledReason"
              type="warning"
              variant="tonal"
              class="mb-4"
              title="前回の続きから再開できません"
              :text="resumeDisabledReason"
            />

            <div
              v-if="phase === 'setup'"
              class="d-flex flex-wrap ga-3 mt-4"
            >
              <v-btn
                color="primary"
                size="large"
                prepend-icon="mdi-download"
                :loading="loadingStandings"
                @click="loadStandings"
              >
                読み込む
              </v-btn>
            </div>

            <div
              v-else-if="phase === 'ready' && plan"
              class="d-flex flex-wrap ga-3 mt-4"
            >
              <v-btn
                v-if="canResume && savedRecord"
                color="primary"
                size="large"
                prepend-icon="mdi-play-circle-outline"
                @click="startProjection(savedRecord.step)"
              >
                続きから再開（{{ savedRecord.step }} / {{ plan.steps.length }} 手目）
              </v-btn>
              <v-btn
                :color="canResume ? 'secondary' : 'primary'"
                :variant="canResume ? 'outlined' : 'flat'"
                size="large"
                prepend-icon="mdi-presentation-play"
                @click="startProjection(0)"
              >
                最初から開始（全 {{ plan.steps.length }} セル）
              </v-btn>
              <v-btn
                variant="text"
                prepend-icon="mdi-refresh"
                :loading="loadingStandings"
                @click="loadStandings"
              >
                再読み込み
              </v-btn>
            </div>
          </v-card-text>
        </v-card>
      </v-container>

      <!-- 投影画面 -->
      <div
        v-else-if="plan && contest"
        ref="projectionRoot"
        class="resolver-stage"
      >
        <header class="resolver-stage__bar">
          <div class="resolver-stage__title">
            <span class="font-weight-bold">{{ contest.name }}</span>
            <v-chip
              size="small"
              variant="tonal"
              color="primary"
              class="ms-2"
            >
              {{ plan.mode === 'icpc' ? 'ICPC' : 'AtCoder' }}
            </v-chip>
          </div>
          <div class="resolver-stage__status">
            <v-chip
              v-if="plan.steps.length === 0"
              size="small"
              color="info"
              variant="tonal"
            >
              開示対象なし
            </v-chip>
            <v-chip
              v-else-if="isFinished"
              size="small"
              color="success"
              variant="tonal"
            >
              全開示完了（{{ plan.steps.length }} / {{ plan.steps.length }}）
            </v-chip>
            <v-chip
              v-else
              size="small"
              color="warning"
              variant="tonal"
            >
              残り {{ remainingTotal }} / {{ plan.steps.length }} セル
            </v-chip>
            <span class="resolver-stage__hint d-none d-md-inline">
              Space / →: 開示 | ←: 戻る | F: {{ isFullscreen ? '全画面解除' : '全画面' }} | H: ガイド
            </span>
          </div>
        </header>

        <div
          v-if="plan.steps.length === 0"
          class="resolver-stage__banner resolver-stage__banner--info"
        >
          開示対象なし（凍結後の未開示セルはありません）
        </div>
        <div
          v-else-if="isFinished"
          class="resolver-stage__banner resolver-stage__banner--done"
        >
          すべての開示が完了しました（一般公開するには管理画面から凍結を解除してください）
        </div>

        <ContestsStandingsResolverTable
          ref="tableRef"
          view-mode="resolver"
          :mode="plan.mode"
          :problems="plan.problems"
          :rows="rows"
          :active-target="activeTarget"
          :active-reveal="activeReveal"
          :remaining-total="remainingTotal"
          :finished="isFinished"
        />

        <div
          v-if="showHelp"
          class="resolver-help"
        >
          <v-card
            elevation="8"
            max-width="460"
            class="w-100"
          >
            <v-card-title class="d-flex align-center justify-space-between">
              <span>操作ガイド</span>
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
                    <td><kbd>Space</kbd> / <kbd>→</kbd></td>
                    <td>次のセルを1件開示する</td>
                  </tr>
                  <tr>
                    <td><kbd>←</kbd></td>
                    <td>1手戻す</td>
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
              <div class="d-flex justify-end ga-2 mt-4">
                <v-btn
                  variant="outlined"
                  color="secondary"
                  size="small"
                  @click="returnToSetup"
                >
                  準備画面へ戻る（再取得）
                </v-btn>
              </div>
            </v-card-text>
          </v-card>
        </div>
      </div>
    </v-main>
  </v-app>
</template>

<style scoped lang="scss">
.resolver-main {
  background: rgb(var(--v-theme-background));
}

.resolver-stage {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100%;
  background: rgb(var(--v-theme-background));
  position: relative;
  overflow: hidden;

  &__bar {
    flex: 0 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    padding: 10px 20px;
    border-bottom: 1px solid var(--mofe-line);
    background: rgb(var(--v-theme-surface));
  }

  &__title {
    display: flex;
    align-items: center;
    font-size: 1.1rem;
  }

  &__status {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  &__hint {
    font-size: 0.8rem;
    color: var(--mofe-muted);
  }

  &__banner {
    flex: 0 0 auto;
    padding: 8px 20px;
    text-align: center;
    font-weight: 600;
    font-size: 0.9rem;

    &--info {
      background: rgba(var(--v-theme-info), 0.14);
      color: rgb(var(--v-theme-on-surface));
    }

    &--done {
      background: var(--mofe-solved-bg);
      color: rgb(var(--v-theme-on-surface));
    }
  }
}

.resolver-help {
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
