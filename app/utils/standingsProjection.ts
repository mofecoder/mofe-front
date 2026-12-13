import type { Contests } from '~/utils/apis/Contests'
import type { StandingData } from '~/types/standings'
import type { Task } from '~/types/task'
import {
  makeResolverRowKey,
  type ResolverCell,
  type ResolverMode,
  type ResolverProblem,
  type ResolverRow
} from './standingsResolver'

export type ProjectionSettings = {
  excludeOpen: boolean
  teamOnly: boolean
  autoRefresh: boolean
  autoScroll: boolean
}

export type ProjectionCellHighlight = 'ac' | 'score-up'

export type ProjectionTableData = {
  problems: ResolverProblem[]
  solvedCounts: number[]
  rows: ResolverRow[]
  frozen: boolean
}

export const DEFAULT_PROJECTION_SETTINGS: ProjectionSettings = {
  excludeOpen: false,
  teamOnly: false,
  autoRefresh: true,
  autoScroll: false
}

function settingsStorageKey(contestSlug: string): string {
  return `mofe:standings-projection:settings:${contestSlug}`
}

export function loadProjectionSettings(contestSlug: string): {
  available: boolean
  settings: ProjectionSettings
} {
  if (!import.meta.client) {
    return { available: false, settings: { ...DEFAULT_PROJECTION_SETTINGS } }
  }
  try {
    const raw = window.localStorage.getItem(settingsStorageKey(contestSlug))
    if (!raw) {
      return { available: true, settings: { ...DEFAULT_PROJECTION_SETTINGS } }
    }
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return { available: true, settings: { ...DEFAULT_PROJECTION_SETTINGS } }
    }
    const obj = parsed as Partial<ProjectionSettings>
    return {
      available: true,
      settings: {
        excludeOpen: typeof obj.excludeOpen === 'boolean' ? obj.excludeOpen : DEFAULT_PROJECTION_SETTINGS.excludeOpen,
        teamOnly: typeof obj.teamOnly === 'boolean' ? obj.teamOnly : DEFAULT_PROJECTION_SETTINGS.teamOnly,
        autoRefresh: typeof obj.autoRefresh === 'boolean' ? obj.autoRefresh : DEFAULT_PROJECTION_SETTINGS.autoRefresh,
        autoScroll: typeof obj.autoScroll === 'boolean' ? obj.autoScroll : DEFAULT_PROJECTION_SETTINGS.autoScroll
      }
    }
  } catch {
    return { available: false, settings: { ...DEFAULT_PROJECTION_SETTINGS } }
  }
}

export function saveProjectionSettings(
  contestSlug: string,
  settings: ProjectionSettings
): boolean {
  if (!import.meta.client) return false
  try {
    window.localStorage.setItem(
      settingsStorageKey(contestSlug),
      JSON.stringify(settings)
    )
    return true
  } catch {
    return false
  }
}

/**
 * contestsApi().list() の分類からサーバー側の開始有無を確認する。
 * PC の時計だけで問題表示を解禁しないために使用する。
 */
export function checkContestStartedOnServer(
  list: Contests,
  slug: string
): 'started' | 'future' | 'unknown' {
  if (
    list.inProgress.some((c) => c.slug === slug) ||
    list.past.some((c) => c.slug === slug) ||
    list.permanent.some((c) => c.slug === slug)
  ) {
    return 'started'
  }
  if (list.future.some((c) => c.slug === slug)) {
    return 'future'
  }
  return 'unknown'
}

function isFullScoreCell(
  score: number | undefined,
  mode: ResolverMode,
  fullPoints: number | null
): boolean {
  if (mode === 'icpc') return score != null
  return score != null && fullPoints != null && score === fullPoints
}

/**
 * API の順位表応答を投影用の表示データに変換する。
 * 順位・得点・時間は再計算せず API の集計をそのまま使用する。
 */
export function buildProjectionTableData(params: {
  standingData: StandingData
  mode: ResolverMode
  tasks?: Pick<Task, 'slug' | 'points'>[]
}): ProjectionTableData {
  const { standingData, mode, tasks } = params
  const pointsBySlug = new Map<string, number>()
  if (mode === 'atcoder') {
    for (const task of tasks ?? []) {
      if (typeof task.points === 'number' && Number.isFinite(task.points)) {
        pointsBySlug.set(task.slug, task.points)
      }
    }
  }

  const problems: ResolverProblem[] = standingData.problems.map((p) => ({
    slug: p.slug,
    position: p.position,
    name: p.name,
    points: mode === 'atcoder' ? (pointsBySlug.get(p.slug) ?? null) : null
  }))
  const solvedCounts = standingData.problems.map((p) => p.solved)

  const rows: ResolverRow[] = standingData.standings.map((row) => {
    const rowKey = makeResolverRowKey(row.user)
    const cells: ResolverCell[] = row.problems.map((cell, idx) => {
      const fullPoints = problems[idx]?.points ?? null
      const fullBefore = isFullScoreCell(cell.score, mode, fullPoints)
      // 凍結中かつ凍結前に満点でないセルだけ砂時計と件数を表示する（既存 Resolver と同じ扱い）
      const hasHourglass = standingData.frozen && !fullBefore && (cell.frozenCount ?? 0) > 0
      return {
        score: cell.score,
        time: cell.time,
        penalty: cell.penalty,
        frozenCount: hasHourglass ? cell.frozenCount : undefined,
        hasHourglass
      }
    })
    return {
      rowKey,
      isTeam: row.user.teamMember !== null,
      rank: row.rank,
      user: {
        ...row.user,
        teamMember: row.user.teamMember ? [...row.user.teamMember] : null
      },
      result: {
        score: row.result.score ?? 0,
        time: row.result.time ?? 0,
        penalty: row.result.penalty ?? null
      },
      problems: cells
    }
  })

  return {
    problems,
    solvedCounts,
    rows,
    frozen: standingData.frozen
  }
}

export function projectionHighlightKey(rowKey: string, problemSlug: string): string {
  return `${rowKey}::${problemSlug}`
}

/**
 * 連続する正常な更新間で、新規 AC と AtCoder の得点増加を検出する。
 */
export function detectProjectionHighlights(params: {
  prevProblems: ResolverProblem[]
  prevRows: ResolverRow[]
  nextProblems: ResolverProblem[]
  nextRows: ResolverRow[]
  mode: ResolverMode
}): Map<string, ProjectionCellHighlight> {
  const { prevProblems, prevRows, nextProblems, nextRows, mode } = params
  const highlights = new Map<string, ProjectionCellHighlight>()

  const prevIndexBySlug = new Map<string, number>()
  for (let i = 0; i < prevProblems.length; i++) {
    prevIndexBySlug.set(prevProblems[i]!.slug, i)
  }
  const prevRowByKey = new Map<string, ResolverRow>()
  for (const row of prevRows) {
    prevRowByKey.set(row.rowKey, row)
  }

  for (const nextRow of nextRows) {
    const prevRow = prevRowByKey.get(nextRow.rowKey)
    // 前回の表に存在しなかった行（参加登録の追加や BAN 解除）は一斉ハイライトしない
    if (!prevRow) continue
    for (let i = 0; i < nextProblems.length; i++) {
      const problem = nextProblems[i]!
      const nextCell = nextRow.problems[i]
      if (!nextCell) continue
      const prevIdx = prevIndexBySlug.get(problem.slug)
      const prevCell = prevIdx !== undefined ? prevRow.problems[prevIdx] : undefined

      if (mode === 'icpc') {
        if (prevCell?.score == null && nextCell.score != null) {
          highlights.set(projectionHighlightKey(nextRow.rowKey, problem.slug), 'ac')
        }
      } else {
        const prevScore = prevCell?.score ?? 0
        const nextScore = nextCell.score ?? 0
        if (nextScore > prevScore) {
          const isFull = problem.points != null && nextScore === problem.points
          highlights.set(
            projectionHighlightKey(nextRow.rowKey, problem.slug),
            isFull ? 'ac' : 'score-up'
          )
        }
      }
    }
  }

  return highlights
}
