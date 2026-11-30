// コードテスト（v4 /code_tests）
export interface CodeTest {
  id: number
  lang: string
  // WJ / CP / WIP は判定中。結果は OK / CE / TLE / MLE / OLE / RE / IE
  status: string
  standardIn: string | null
  // 先頭 100,000 文字
  standardOut: string | null
  standardError: string | null
  // 元のバイト数（null は不明）
  stdoutSize: number | null
  stderrSize: number | null
  // CE のときだけ
  compileError: string | null
  // OK で 0、RE で終了コード（シグナルは 128 + 番号）、TLE / MLE は null
  exitCode: number | null
  executionTime: number | null
  executionMemory: number | null
  createdAt: string
}

export interface CreateCodeTestParams {
  contestSlug: string
  lang: string
  source: string
  stdin: string
}

export const PENDING_CODE_TEST_STATUSES = ['WJ', 'CP', 'WIP']
