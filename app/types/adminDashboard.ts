// 管理画面のダッシュボード (GET /v4/admin/dashboard/*)
// ステータスや言語などの値をキーにすると $api の camelCase 変換で壊れるので、backend は配列で返す

export type StatusCount = {
  status: string
  count: number
}

export type JudgeWorker = {
  id: string
  hostname: string
  imageTag: string
  cpuModel: string | null
  slots: number
  benchMs: number | null
  accepting: boolean
  startedAt: string
  heartbeatAt: string
  alive: boolean
  // lease 中の提出とコードテストの数
  running: number
  judgedLastHour: number
}

export type StuckSubmission = {
  id: number
  status: string
  lang: string
  judgeWorker: string | null
  judgeAttempts: number
  leaseUntil: string | null
  createdAt: string
  updatedAt: string
  contestSlug: string | null
  problemPosition: string | null
  problemName: string | null
  userName: string | null
}

export type StuckList = {
  count: number
  items: StuckSubmission[]
}

export type DashboardAlert = {
  level: 'warning' | 'error'
  message: string
}

export type JudgeDashboard = {
  now: string
  workers: JudgeWorker[]
  queue: {
    submissions: {
      byStatus: StatusCount[]
      total: number
      leased: number
      unleased: number
      byJudge: { legacy: number, current: number }
    }
    codeTests: {
      byStatus: StatusCount[]
      total: number
    }
    oldestWaitingAt: string | null
  }
  stuck: {
    leaseExpired: StuckList
    retrying: StuckList
    legacyStale: StuckList
  }
  alerts: DashboardAlert[]
}

export type SubmissionStats = {
  hours: number
  from: string
  to: string
  hourly: { hour: string, submitted: number, judged: number }[]
  byStatus: StatusCount[]
  byLanguage: { lang: string, name: string, legacy: boolean, count: number }[]
  // worker が null は旧ジャッジ (またはジャッジ前)
  byWorker: { worker: string | null, hostname: string | null, count: number, ie: number }[]
  wait: {
    count: number
    averageSec: number | null
    p50Sec: number | null
    p95Sec: number | null
  }
  recentIe: {
    id: number
    contestSlug: string | null
    problemPosition: string | null
    problemName: string | null
    userName: string | null
    lang: string
    judgeWorker: string | null
    judgeAttempts: number
    createdAt: string
  }[]
}

export type CodeTestStats = {
  total: number
  byStatus: StatusCount[]
  bytes: {
    source: number
    stdin: number
    stdout: number
    stderr: number
    compileError: number
    total: number
  }
  // source_size が記録されていない (列を足す前の) 件数
  unknownSourceSize: number
  daily: { date: string, count: number }[]
  expiringSoon: number
  expired: number
  topUsers: { userId: number, userName: string | null, count: number, bytes: number }[]
}

export type UploadStats = {
  completed: { count: number, bytes: number }
  pending: number
  rejected: number
  deleted: number
  stalePending: number
  quotaBytes: number
  topUsers: {
    userId: number
    userName: string | null
    role: string | null
    count: number
    bytes: number
    // admin は上限なしで null
    quotaBytes: number | null
  }[]
  daily: { date: string, count: number, bytes: number }[]
}
