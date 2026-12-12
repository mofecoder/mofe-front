import type { JudgeType } from '~/types/problems'

export type Difficulty =
  | 'Milk' |
  'Assam' |
  'Benihuki' |
  'Ceylon' |
  'Darjeeling' |
  'Earlgray' |
  'Flavor' |
  'ผักชี'

export type Sample = {
  input: string
  output: string
  explanation?: string
}

export interface Task {
  slug: string
  executionTimeLimit: number
  position: string
  name: string
  difficulty: Difficulty
  points: number
  accepted: boolean
}

export interface TaskDetail extends Task {
  executionMemoryLimit?: number
  statement: string
  outputFormat: string
  inputFormat: string
  constraints: string
  partialScores: string
  samples: Sample[]
  // この問題で TLE ノックアウトを使えるか（問題の設定とデフォルトから決まる）
  tleKnockout: boolean
  judgeType: JudgeType
}
