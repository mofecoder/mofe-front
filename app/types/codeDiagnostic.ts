// エディタの行に出すメッセージ (コンパイルエラーなど)
export interface CodeDiagnostic {
  // 1 始まり
  line: number
  // 1 始まり。ないときは行全体
  column?: number
  severity: 'error' | 'warning' | 'info'
  message: string
}
