import type { ProblemScore, Standing, StandingData, StandingUser } from '~/types/standings'
import type { Task } from '~/types/task'

export type ResolverMode = 'icpc' | 'atcoder'
export type ResolverVerdict = 'yes' | 'partial' | 'no'

export type ResolverCell = {
  score?: number
  time?: number
  penalty?: number | null
  frozenCount?: number
  hasHourglass: boolean
}

export type ResolverResult = {
  score: number
  time: number
  penalty: number | null
}

export type ResolverRow = {
  rowKey: string
  isTeam: boolean
  rank: number
  user: StandingUser
  result: ResolverResult
  problems: ResolverCell[]
}

export type ResolverProblem = {
  slug: string
  position: string
  name: string | null
  points: number | null
}

export type ResolverStep = {
  rowKey: string
  problemSlug: string
  problemIndex: number
  verdict: ResolverVerdict
  scoreDelta: number
  nextCell: ProblemScore
}

export type ResolverTarget = {
  rowKey: string
  problemSlug: string
  problemIndex: number
}

export type ResolverPlan = {
  mode: ResolverMode
  penaltyTime: number
  problems: ResolverProblem[]
  initialRows: ResolverRow[]
  steps: ResolverStep[]
  inputHash: string
}

export type BuildResolverPlanInput = {
  mode: ResolverMode
  penaltyTime: number
  tasks?: Pick<Task, 'slug' | 'points'>[]
  frozenData: StandingData
  finalData: StandingData
}

export type BuildResolverPlanResult =
  { ok: true, plan: ResolverPlan } |
  { ok: false, error: string }

export type SavedResolverProgress = {
  teamOnly: boolean
  excludeOpen: boolean
  step: number
  hash: string
}

/**
 * 行を一意に識別するキーを作る。個人とチームの同名衝突を防ぐため teamMember の有無を含める。
 */
export function makeResolverRowKey(user: StandingUser): string {
  return `${user.teamMember !== null ? '1' : '0'}:${user.name}`
}

/**
 * 行キーの比較（個人 → チーム、同種なら UTF-16 コード単位昇順）。
 * 端末のロケールに依存させないため localeCompare は使わない。
 */
export function compareResolverRowKey(
  a: { isTeam: boolean, user: { name: string } },
  b: { isTeam: boolean, user: { name: string } }
): number {
  if (a.isTeam !== b.isTeam) return a.isTeam ? 1 : -1
  if (a.user.name < b.user.name) return -1
  if (a.user.name > b.user.name) return 1
  return 0
}

/**
 * 初期表示用の比較（得点降順 → 時間昇順 → 行キー昇順）。
 */
function compareInitialRows(
  a: { isTeam: boolean, user: { name: string }, result: { score?: number, time?: number } },
  b: { isTeam: boolean, user: { name: string }, result: { score?: number, time?: number } }
): number {
  const scoreDiff = (b.result.score ?? 0) - (a.result.score ?? 0)
  if (scoreDiff !== 0) return scoreDiff
  const timeDiff = (a.result.time ?? 0) - (b.result.time ?? 0)
  if (timeDiff !== 0) return timeDiff
  return compareResolverRowKey(a, b)
}

/**
 * 開示進行中の安定ソート比較（得点降順 → 時間昇順。同点・同時間なら直前の順を保つ）。
 */
function compareScoreAndTime(a: ResolverRow, b: ResolverRow): number {
  const scoreDiff = b.result.score - a.result.score
  if (scoreDiff !== 0) return scoreDiff
  return a.result.time - b.result.time
}

/**
 * 1, 2, 2, 4 の形式で順位を付ける。
 */
export function assignResolverRanks(rows: ResolverRow[]): void {
  for (let i = 0; i < rows.length; i++) {
    const cur = rows[i]!
    const prev = rows[i - 1]
    if (
      prev &&
      prev.result.score === cur.result.score &&
      prev.result.time === cur.result.time
    ) {
      cur.rank = prev.rank
    } else {
      cur.rank = i + 1
    }
  }
}

/**
 * backend/app/services/standings/builder.rb と同じ規則で行の成績を再計算する。
 */
export function computeRowResult(
  cells: ResolverCell[],
  mode: ResolverMode,
  penaltyTime: number
): ResolverResult {
  if (mode === 'icpc') {
    let scoreSum = 0
    let timeSum = 0
    let penaltySum = 0
    for (const cell of cells) {
      // ICPC は score が null・未定義でなければ解答済み（0点でも真偽値変換しない）
      if (cell.score != null) {
        scoreSum += 1
        timeSum += cell.time ?? 0
        penaltySum += cell.penalty ?? 0
      }
    }
    return {
      score: scoreSum,
      time: timeSum + penaltySum * penaltyTime,
      penalty: penaltySum === 0 ? null : penaltySum
    }
  }

  let scoreSum = 0
  let timeMax = 0
  let penaltySum = 0
  for (const cell of cells) {
    if (cell.score != null && cell.score > 0) {
      scoreSum += cell.score
      const t = cell.time ?? 0
      if (t > timeMax) timeMax = t
      penaltySum += cell.penalty ?? 0
    }
  }
  return {
    score: scoreSum,
    time: timeMax + penaltySum * penaltyTime,
    penalty: penaltySum === 0 ? null : penaltySum
  }
}

/**
 * 現在の表示順で下から最初の砂時計を持つ行を探し、その行の一番左の砂時計を返す。
 */
export function findNextTarget(
  rows: ResolverRow[],
  problems: ResolverProblem[]
): ResolverTarget | null {
  for (let r = rows.length - 1; r >= 0; r--) {
    const row = rows[r]!
    for (let c = 0; c < row.problems.length; c++) {
      if (row.problems[c]!.hasHourglass) {
        return {
          rowKey: row.rowKey,
          problemSlug: problems[c]!.slug,
          problemIndex: c
        }
      }
    }
  }
  return null
}

function cloneCell(cell: ResolverCell): ResolverCell {
  return {
    score: cell.score,
    time: cell.time,
    penalty: cell.penalty,
    frozenCount: cell.frozenCount,
    hasHourglass: cell.hasHourglass
  }
}

export function cloneResolverRows(rows: ResolverRow[]): ResolverRow[] {
  return rows.map((row) => ({
    rowKey: row.rowKey,
    isTeam: row.isTeam,
    rank: row.rank,
    user: {
      ...row.user,
      teamMember: row.user.teamMember ? [...row.user.teamMember] : null
    },
    result: { ...row.result },
    problems: row.problems.map(cloneCell)
  }))
}

/**
 * 1手分の開示を適用する（セル置換・成績再計算・必要なら安定ソートと順位再付与）。
 */
export function applyStepToRowOnly(
  rows: ResolverRow[],
  step: ResolverStep,
  mode: ResolverMode,
  penaltyTime: number
): boolean {
  const row = rows.find((r) => r.rowKey === step.rowKey)
  if (!row) return false
  row.problems[step.problemIndex] = {
    score: step.nextCell.score,
    time: step.nextCell.time,
    penalty: step.nextCell.penalty,
    frozenCount: undefined,
    hasHourglass: false
  }
  row.result = computeRowResult(row.problems, mode, penaltyTime)
  return true
}

export function sortAndRankResolverRows(rows: ResolverRow[]): void {
  rows.sort(compareScoreAndTime)
  assignResolverRanks(rows)
}

/**
 * 初期表から指定手数まで演出なしで再生する（巻き戻し・途中再開で共用）。
 */
export function replayResolverRows(plan: ResolverPlan, stepCount: number): ResolverRow[] {
  const clamped = Math.max(0, Math.min(stepCount, plan.steps.length))
  const rows = cloneResolverRows(plan.initialRows)
  for (let i = 0; i < clamped; i++) {
    applyStepToRowOnly(rows, plan.steps[i]!, plan.mode, plan.penaltyTime)
    sortAndRankResolverRows(rows)
  }
  return rows
}

function isAlreadyFullBeforeFreeze(
  cell: ProblemScore,
  mode: ResolverMode,
  fullPoints: number | null
): boolean {
  if (mode === 'icpc') {
    return cell.score != null
  }
  return cell.score != null && fullPoints != null && cell.score === fullPoints
}

function sameCellDisplayValues(a: ProblemScore, b: ProblemScore): boolean {
  return a.score === b.score && a.time === b.time && a.penalty === b.penalty
}

function serializeOptionalNumber(v: number | null | undefined): [number, number | null] {
  if (v === undefined) return [0, null]
  if (v === null) return [1, null]
  return [2, v]
}

/**
 * 非 HTTPS の開発環境でも動く純 JS の SHA-256（UTF-8 入力 → 64桁小文字 hex）。
 */
export function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input)
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]
  const h = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ]

  const bitLen = bytes.length * 8
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64
  const padded = new Uint8Array(paddedLen)
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false)
  view.setUint32(paddedLen - 4, bitLen >>> 0, false)

  const w = new Uint32Array(64)
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false)
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15]! >>> 7) | (w[i - 15]! << 25)) ^
        ((w[i - 15]! >>> 18) | (w[i - 15]! << 14)) ^
        (w[i - 15]! >>> 3)
      const s1 = ((w[i - 2]! >>> 17) | (w[i - 2]! << 15)) ^
        ((w[i - 2]! >>> 19) | (w[i - 2]! << 13)) ^
        (w[i - 2]! >>> 10)
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0
    }

    let a = h[0]!
    let b = h[1]!
    let c = h[2]!
    let d = h[3]!
    let e = h[4]!
    let f = h[5]!
    let g = h[6]!
    let hh = h[7]!

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))
      const ch = (e & f) ^ (~e & g)
      const temp1 = (hh + S1 + ch + k[i]! + w[i]!) >>> 0
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (S0 + maj) >>> 0

      hh = g
      g = f
      f = e
      e = (d + temp1) >>> 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) >>> 0
    }

    h[0] = (h[0]! + a) >>> 0
    h[1] = (h[1]! + b) >>> 0
    h[2] = (h[2]! + c) >>> 0
    h[3] = (h[3]! + d) >>> 0
    h[4] = (h[4]! + e) >>> 0
    h[5] = (h[5]! + f) >>> 0
    h[6] = (h[6]! + g) >>> 0
    h[7] = (h[7]! + hh) >>> 0
  }

  return h.map((x) => x.toString(16).padStart(8, '0')).join('')
}

/**
 * 再開可否判定用のハッシュを作る。
 * 凍結版・最終版の両方を初期表示順（得点降順・時間昇順・行キー昇順）にそろえ、
 * 問題列も凍結版に合わせてから固定の項目順で直列化する。
 */
function computeInputHash(params: {
  mode: ResolverMode
  penaltyTime: number
  problems: ResolverProblem[]
  canonicalFrozenRows: { rowKey: string, standing: Standing }[]
  canonicalFinalRows: { rowKey: string, standing: Standing, alignedProblems: ProblemScore[] }[]
}): string {
  const payload = [
    params.mode,
    params.penaltyTime,
    params.problems.map((p) => [p.slug, p.position, params.mode === 'atcoder' ? p.points : null]),
    params.canonicalFrozenRows.map(({ rowKey, standing }) => [
      rowKey,
      standing.user.name,
      standing.user.atcoderId,
      standing.user.atcoderRating,
      standing.user.teamMember,
      standing.user.open,
      serializeOptionalNumber(standing.result.score),
      serializeOptionalNumber(standing.result.time),
      serializeOptionalNumber(standing.result.penalty),
      standing.problems.map((c) => [
        serializeOptionalNumber(c.score),
        serializeOptionalNumber(c.time),
        serializeOptionalNumber(c.penalty),
        c.frozenCount ?? 0
      ])
    ]),
    params.canonicalFinalRows.map(({ rowKey, standing, alignedProblems }) => [
      rowKey,
      serializeOptionalNumber(standing.result.score),
      serializeOptionalNumber(standing.result.time),
      serializeOptionalNumber(standing.result.penalty),
      standing.rank,
      alignedProblems.map((c) => [
        serializeOptionalNumber(c.score),
        serializeOptionalNumber(c.time),
        serializeOptionalNumber(c.penalty),
        c.isInProgress ? 1 : 0
      ])
    ])
  ]
  return sha256Hex(JSON.stringify(payload))
}

/**
 * 凍結版・最終版の整合性検証と全開示シミュレーションを行い、開示手順列を構築する。
 */
export function buildResolverPlan(input: BuildResolverPlanInput): BuildResolverPlanResult {
  const { mode, penaltyTime, tasks, frozenData, finalData } = input

  if (!frozenData.frozen) {
    return {
      ok: false,
      error: '凍結版の順位表を取得できませんでした（凍結が解除されている可能性があります）。再取得してください。'
    }
  }
  if (finalData.frozen) {
    return {
      ok: false,
      error: '最終版の順位表が凍結状態のまま返されました。管理者権限と凍結状態を確認して再取得してください。'
    }
  }

  // 1. 問題列の照合（凍結版の問題列順を基準にする）
  const frozenSlugs = new Set<string>()
  for (const p of frozenData.problems) {
    if (frozenSlugs.has(p.slug)) {
      return { ok: false, error: '凍結版の問題一覧に重複があります。再取得してください。' }
    }
    frozenSlugs.add(p.slug)
  }

  const finalProblemIndexBySlug = new Map<string, number>()
  for (let i = 0; i < finalData.problems.length; i++) {
    const slug = finalData.problems[i]!.slug
    if (finalProblemIndexBySlug.has(slug)) {
      return { ok: false, error: '最終版の問題一覧に重複があります。再取得してください。' }
    }
    finalProblemIndexBySlug.set(slug, i)
  }

  if (frozenData.problems.length !== finalData.problems.length) {
    return { ok: false, error: '凍結版と最終版で問題数が一致しません。再取得してください。' }
  }
  for (const p of frozenData.problems) {
    if (!finalProblemIndexBySlug.has(p.slug)) {
      return { ok: false, error: `最終版に問題「${p.position}」が見つかりません。再取得してください。` }
    }
  }

  // 2. AtCoder の配点確認（ICPC は配点を参照しない）
  const pointsBySlug = new Map<string, number>()
  if (mode === 'atcoder') {
    for (const t of tasks ?? []) {
      if (typeof t.points === 'number' && Number.isFinite(t.points)) {
        pointsBySlug.set(t.slug, t.points)
      }
    }
  }

  const problems: ResolverProblem[] = []
  for (const p of frozenData.problems) {
    if (mode === 'atcoder') {
      const points = pointsBySlug.get(p.slug)
      if (points === undefined) {
        return {
          ok: false,
          error: `問題「${p.position}」の配点が取得できませんでした。再取得してください。`
        }
      }
      problems.push({ slug: p.slug, position: p.position, name: p.name, points })
    } else {
      problems.push({ slug: p.slug, position: p.position, name: p.name, points: null })
    }
  }

  // 3. 行の照合（teamMember の有無 + name で識別）
  const problemCount = problems.length
  const frozenRowByKey = new Map<string, Standing>()
  for (const row of frozenData.standings) {
    if (row.problems.length !== problemCount) {
      return { ok: false, error: '凍結版の行と問題数が一致しません。再取得してください。' }
    }
    const key = makeResolverRowKey(row.user)
    if (frozenRowByKey.has(key)) {
      return { ok: false, error: '凍結版に重複した参加者が含まれています。再取得してください。' }
    }
    frozenRowByKey.set(key, row)
  }

  const finalRowByKey = new Map<string, Standing>()
  const alignedFinalProblemsByKey = new Map<string, ProblemScore[]>()
  for (const row of finalData.standings) {
    if (row.problems.length !== problemCount) {
      return { ok: false, error: '最終版の行と問題数が一致しません。再取得してください。' }
    }
    const key = makeResolverRowKey(row.user)
    if (finalRowByKey.has(key)) {
      return { ok: false, error: '最終版に重複した参加者が含まれています。再取得してください。' }
    }
    finalRowByKey.set(key, row)

    const aligned: ProblemScore[] = problems.map((p) => {
      const idx = finalProblemIndexBySlug.get(p.slug)!
      return row.problems[idx]!
    })
    alignedFinalProblemsByKey.set(key, aligned)
  }

  if (frozenRowByKey.size !== finalRowByKey.size) {
    return { ok: false, error: '凍結版と最終版で参加者数が一致しません。再取得してください。' }
  }
  for (const key of frozenRowByKey.keys()) {
    if (!finalRowByKey.has(key)) {
      return { ok: false, error: '凍結版と最終版で参加者が一致しません。再取得してください。' }
    }
  }

  // 4. ICPC のジャッジ中チェック（最終版の対象セルに1つでも isInProgress が true なら止める）
  if (mode === 'icpc') {
    for (const aligned of alignedFinalProblemsByKey.values()) {
      for (const cell of aligned) {
        if (cell.isInProgress) {
          return {
            ok: false,
            error: 'ジャッジ中の提出が残っています。すべてのジャッジが完了してから再取得してください。'
          }
        }
      }
    }
  }

  // 5. セルごとの得点逆転チェック
  for (const [key, frozenRow] of frozenRowByKey.entries()) {
    const finalProblems = alignedFinalProblemsByKey.get(key)!
    for (let i = 0; i < problemCount; i++) {
      const frozenCell = frozenRow.problems[i]!
      const finalCell = finalProblems[i]!
      if (mode === 'icpc') {
        if (frozenCell.score != null && finalCell.score == null) {
          return {
            ok: false,
            error: '凍結版と最終版の間で解答状態が逆転しています。再取得してください。'
          }
        }
      } else {
        if ((finalCell.score ?? 0) < (frozenCell.score ?? 0)) {
          return {
            ok: false,
            error: '凍結版と最終版の間で得点が減少しています。再取得してください。'
          }
        }
      }
    }
  }

  // 6. 初期表示の構築（凍結版を得点降順・時間昇順・行キー昇順で並べ直す）
  const canonicalFrozenEntries = Array.from(frozenRowByKey.entries()).map(([rowKey, standing]) => ({
    rowKey,
    isTeam: standing.user.teamMember !== null,
    user: standing.user,
    result: standing.result,
    standing
  }))
  canonicalFrozenEntries.sort(compareInitialRows)

  const initialRows: ResolverRow[] = canonicalFrozenEntries.map(({ rowKey, isTeam, standing }) => {
    const cells: ResolverCell[] = standing.problems.map((cell, idx) => {
      const fullBefore = isAlreadyFullBeforeFreeze(cell, mode, problems[idx]!.points)
      const hasHourglass = !fullBefore && (cell.frozenCount ?? 0) > 0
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
      isTeam,
      rank: 0,
      user: {
        ...standing.user,
        teamMember: standing.user.teamMember ? [...standing.user.teamMember] : null
      },
      result: {
        score: standing.result.score ?? 0,
        time: standing.result.time ?? 0,
        penalty: standing.result.penalty ?? null
      },
      problems: cells
    }
  })
  assignResolverRanks(initialRows)

  // 7. 全開示シミュレーションと手順列の生成
  const simRows = cloneResolverRows(initialRows)
  const steps: ResolverStep[] = []

  while (true) {
    const target = findNextTarget(simRows, problems)
    if (!target) break

    const row = simRows.find((r) => r.rowKey === target.rowKey)!
    const currentCell = row.problems[target.problemIndex]!
    const finalCell = alignedFinalProblemsByKey.get(target.rowKey)![target.problemIndex]!
    const fullPoints = problems[target.problemIndex]!.points

    let verdict: ResolverVerdict
    let scoreDelta: number
    if (mode === 'icpc') {
      if (finalCell.score != null) {
        verdict = 'yes'
        scoreDelta = 1
      } else {
        verdict = 'no'
        scoreDelta = 0
      }
    } else {
      const prevScore = currentCell.score ?? 0
      const nextScore = finalCell.score ?? 0
      scoreDelta = nextScore - prevScore
      if (finalCell.score != null && fullPoints != null && finalCell.score === fullPoints) {
        verdict = 'yes'
      } else if (scoreDelta > 0) {
        verdict = 'partial'
      } else {
        verdict = 'no'
      }
    }

    const step: ResolverStep = {
      rowKey: target.rowKey,
      problemSlug: target.problemSlug,
      problemIndex: target.problemIndex,
      verdict,
      scoreDelta,
      nextCell: {
        score: finalCell.score,
        time: finalCell.time,
        penalty: finalCell.penalty
      }
    }
    steps.push(step)

    applyStepToRowOnly(simRows, step, mode, penaltyTime)
    sortAndRankResolverRows(simRows)
  }

  // 8. 全開示後のシミュレーション結果と最終版の完全照合
  for (const simRow of simRows) {
    const finalRow = finalRowByKey.get(simRow.rowKey)!
    const finalResultScore = finalRow.result.score ?? 0
    const finalResultTime = finalRow.result.time ?? 0
    const finalResultPenalty = finalRow.result.penalty ?? null
    if (
      simRow.result.score !== finalResultScore ||
      simRow.result.time !== finalResultTime ||
      simRow.result.penalty !== finalResultPenalty ||
      simRow.rank !== finalRow.rank
    ) {
      return {
        ok: false,
        error: '全開示後の成績・順位が最終版と一致しませんでした（取得の間に変更があった可能性があります）。再取得してください。'
      }
    }

    const alignedFinalProblems = alignedFinalProblemsByKey.get(simRow.rowKey)!
    for (let i = 0; i < problemCount; i++) {
      if (!sameCellDisplayValues(simRow.problems[i]!, alignedFinalProblems[i]!)) {
        return {
          ok: false,
          error: '全開示後のセル内容が最終版と一致しませんでした（取得の間に変更があった可能性があります）。再取得してください。'
        }
      }
    }
  }

  // 9. 再開判定用ハッシュの計算（両 API の同順位内の行順に依存しない）
  const canonicalFinalEntries = Array.from(finalRowByKey.entries()).map(([rowKey, standing]) => ({
    rowKey,
    isTeam: standing.user.teamMember !== null,
    user: standing.user,
    result: standing.result,
    standing,
    alignedProblems: alignedFinalProblemsByKey.get(rowKey)!
  }))
  canonicalFinalEntries.sort(compareInitialRows)

  const inputHash = computeInputHash({
    mode,
    penaltyTime,
    problems,
    canonicalFrozenRows: canonicalFrozenEntries,
    canonicalFinalRows: canonicalFinalEntries
  })

  return {
    ok: true,
    plan: {
      mode,
      penaltyTime,
      problems,
      initialRows,
      steps,
      inputHash
    }
  }
}

function progressStorageKey(contestSlug: string, userName: string): string {
  return `mofe:standings-resolver:${contestSlug}:${userName}`
}

export function loadResolverProgress(
  contestSlug: string,
  userName: string
): { available: boolean, record: SavedResolverProgress | null } {
  if (!import.meta.client) return { available: false, record: null }
  try {
    const raw = window.sessionStorage.getItem(progressStorageKey(contestSlug, userName))
    if (!raw) return { available: true, record: null }
    const parsed: unknown = JSON.parse(raw)
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof (parsed as SavedResolverProgress).teamOnly !== 'boolean' ||
      typeof (parsed as SavedResolverProgress).excludeOpen !== 'boolean' ||
      typeof (parsed as SavedResolverProgress).step !== 'number' ||
      !Number.isInteger((parsed as SavedResolverProgress).step) ||
      typeof (parsed as SavedResolverProgress).hash !== 'string'
    ) {
      return { available: true, record: null }
    }
    return { available: true, record: parsed as SavedResolverProgress }
  } catch {
    return { available: false, record: null }
  }
}

export function saveResolverProgress(
  contestSlug: string,
  userName: string,
  record: SavedResolverProgress
): boolean {
  if (!import.meta.client) return false
  try {
    window.sessionStorage.setItem(
      progressStorageKey(contestSlug, userName),
      JSON.stringify(record)
    )
    return true
  } catch {
    return false
  }
}

export function clearResolverProgress(contestSlug: string, userName: string): void {
  if (!import.meta.client) return
  try {
    window.sessionStorage.removeItem(progressStorageKey(contestSlug, userName))
  } catch {
    // ストレージ不可時は無視する
  }
}
