import type { Task } from '~/types/task'

type Result =
  | 'WJ' |
  'AC' |
  'WA' |
  'TLE' |
  'RE' |
  'OLE' |
  'QLE' |
  'IE' |
  'CE' |
  'MLE' |
  'WR' |
  'CP'

export type SubmissionResult = Result

export interface Submit {
  id: number
  timestamp: Date
  user: {
    name: string
  }
  task: Task
  status: Result
  lang: string
  executionTime: number | null
  executionMemory: number | null
  point: number
  public: boolean
  judgeStatus: { completed: number, all: number } | null
  // デバッグ提出（各テストケースの出力を3日間保存する提出）か
  debug: boolean
  // TLE ノックアウト（TLE の後、部分点の得られるケースだけを実行する）の提出か
  tleKnockout: boolean
}

// デバッグ提出で保存する出力のストリーム
export type OutputStream =
  | 'user_stdout' |
  'user_stderr' |
  'checker_stdout' |
  'checker_stderr' |
  'interactor_stdout' |
  'interactor_stderr'

export interface TestcaseOutputStream {
  stream: OutputStream
  // 元の大きさ（分からなければ null）
  size: number | null
  // 保存したバイト数（保存できなかったら null）
  saved: number | null
  // 先頭だけを保存したか
  truncated: boolean
  // 保存できなかった理由
  error: 'capture' | 'upload' | null
}

export interface TestcaseOutputs {
  // 保存期間（3日）を過ぎたか
  expired: boolean
  streams: TestcaseOutputStream[]
}

export interface TestcaseResult {
  id: number
  testcaseName: string | null
  status: Result
  executionTime: number
  executionMemory: number
  score?: number
  // デバッグ提出の出力。見られる人にだけキーがあり、保存していなければ null
  outputs?: TestcaseOutputs | null
}

export interface TestcaseSetResult {
  name: string
  score: number
  point: number
  testcases: string[] | null
  // skip: TLE ノックアウトで実行しなかったケース
  results: Record<
    'ac' | 'wa' | 'tle' | 'mle' | 'ole' | 'qle' | 're' | 'skip',
    number
  >
}

export interface SubmissionDetail extends Submit {
  source: string
  sampleCount: number | null
  compileError: string | null
  permission: boolean
  testcaseResults: TestcaseResult[]
  testcaseSets: TestcaseSetResult[]
  // TLE ノックアウトで実行しなかったケースの名前（名前を見られないときは空）
  skippedTestcases?: string[]
}

export interface SubmissionSource {
  id: number
  lang: string
  status: string
  point: number | null
  createdAt: string
  user: string
  source: string
}
