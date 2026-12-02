export type CodeTestStatus = 'WJ' | 'CP' | 'WIP' | 'OK' | 'CE' | 'TLE' | 'MLE' | 'OLE' | 'RE' | 'IE'
export interface CodeTest {
  id: number
  lang: string
  // WJ / CP / WIP はジャッジ中。結果は OK / CE / TLE / MLE / OLE / RE / IE
  status: CodeTestStatus
  standardIn: string | null
  standardOut: string | null
  standardError: string | null
  stdoutSize: number | null
  stderrSize: number | null
  compileError: string | null
  exitCode: number | null
  executionTime: number | null
  executionMemory: number | null
  createdAt: string
}

// GET /v4/code_tests/latest。まだ無ければ null
export interface LatestCodeTest extends CodeTest {
  // バケットから読めなかったときは null
  source: string | null
}
export interface LatestCodeTestResponse {
  codeTest: LatestCodeTest | null
}

export interface CreateCodeTestParams {
  contestSlug: string
  lang: string
  source: string
  stdin: string
}

export const PENDING_CODE_TEST_STATUSES: CodeTestStatus[] = ['WJ', 'CP', 'WIP']
