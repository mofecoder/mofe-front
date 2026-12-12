import type { Difficulty, Sample } from '~/types/task'
import type { Contest } from '~/types/contest'

// 判定方式。interactive は提出と interactor をパイプでつないで判定する
export type JudgeType = 'batch' | 'interactive'

export interface ProblemParams {
  name: string
  difficulty: Difficulty
  statement: string
  inputFormat: string
  outputFormat: string
  constraints: string
  partialScores: string | null
  executionTimeLimit: number
  executionMemoryLimit?: number
  submissionLimit1: string | number | null
  submissionLimit2: string | number | null
}

export interface ProblemBase {
  name: string
  difficulty: Difficulty
}

export interface Problem extends ProblemBase {
  id: number
  writerUser: string
  tester: boolean
  contest: null | {
    slug: string
    name: string
  }
}

export interface ProblemDetail {
  id: number
  canEdit: boolean
  slug: string | null
  executionTimeLimit: number
  executionMemoryLimit?: number
  name: string
  difficulty: Difficulty
  writerUser: string
  statement: string
  constraints: string
  partialScores: string | null
  inputFormat: string
  outputFormat: string
  checkerPath: string | null
  samples: Sample[] | null
  testers: string[]
  contest: Contest | null
  submissionLimit1: number | null
  submissionLimit2: number | null
  // この問題で TLE ノックアウトを使えるか（デフォルトは false）
  tleKnockout: boolean
  judgeType: JudgeType
  // interactor のソースのパス（無ければ null）
  interactorPath: string | null
  editorial: string | null
}

export type AggregateType = 'all' | 'sum' | 'max' | 'min'

export interface TestcaseSet {
  id: number
  name: string
  points: number
  aggregateType: AggregateType
  isSample: boolean
}

export interface Testcase {
  id: number
  name: string
  testcaseSets: boolean[]
}
