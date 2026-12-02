// コンパイラの出力から、エディタの行に出すメッセージを取り出す
// ジャッジのソースファイル名は Main.<拡張子> に固定されているので、それを手がかりにする。
// 当てはまる形式がなければ空の配列を返す (コンパイルエラーの全文は別に表示しているので、情報は失われない)
import type { CodeDiagnostic } from '~/types/codeDiagnostic'

type Severity = CodeDiagnostic['severity']

// 多すぎるとエディタが重くなるので、この数で打ち切る
const MAX_DIAGNOSTICS = 200
// 位置だけの行のあと、メッセージの行を探す範囲 (gfortran、Crystal、rustc、Python)
const LOOKAHEAD = 8

// 前に付くディレクトリ (./ や /tmp/xxx/ など)
const DIR = String.raw`(?:[^\s"'(]*[\\/])?`
const MAIN = String.raw`${DIR}Main\.\w+`

// Main.cs(5,29): error CS1002: msg [/path/x.csproj] (C#、tsc)、Main.nim(3, 5) Error: msg (Nim)
const PAREN_RE = new RegExp(
  String.raw`^\s*${MAIN}\((\d+),\s*(\d+)\):?\s+(error|warning|info|hint)\b[^:]*:\s*(.*)$`,
  'i'
)
// Main.cpp:3:5: error: msg (gcc、clang、kotlinc、swiftc、zig)、./Main.go:4:2: msg、Main.java:3: error: msg、
// gfortran の Main.f90:4:7: (メッセージは数行あと)、Crystal の In Main.cr:3:5、ruby の ruby: Main.rb:3: msg
const COLON_RE = new RegExp(
  String.raw`^\s*(?:In\s+|[\w.+-]+:\s+)?${MAIN}:(\d+):(?:(\d+):?)?(.*)$`
)
// tsc の --pretty は「- error TS2322: msg」になる
const SEVERITY_RE =
  /^\s*(?:-\s*)?(fatal error|error|warning|note|エラー|警告|注意)(?:\s+[A-Z]+\d+)?\s*:\s*(.*)$/i
// gfortran と Crystal のメッセージの行
const TRAILING_MESSAGE_RE = /^\s*(error|fatal error|warning)\s*:\s*(.*)$/i
// rustc: error[E0425]: msg の次の行に --> Main.rs:3:20
const RUST_HEADER_RE = /^(error|warning)(?:\[\w+\])?:\s*(.*)$/
const RUST_LOCATION_RE = new RegExp(
  String.raw`^\s*-->\s*${MAIN}:(\d+):(\d+)`
)
// Python: File "Main.py", line 3 のあと、SyntaxError: msg
const PYTHON_FILE_RE = new RegExp(
  String.raw`^\s*File "${DIR}Main\.py", line (\d+)`
)
const PYTHON_MESSAGE_RE = /^(\w*(?:Error|Exception|Warning)\w*)(?::\s*(.*))?$/
// PHP: PHP Parse error:  msg in Main.php on line 3
const PHP_RE = new RegExp(
  String.raw`^(?:PHP\s+)?(Parse error|Fatal error|Warning|Notice|Deprecated):\s*(.*?)\s+in\s+${DIR}Main\.php\s+on line\s+(\d+)`
)

function toSeverity(word: string): Severity {
  const w = word.toLowerCase()
  if (w === 'warning' || w === '警告' || w === 'deprecated') return 'warning'
  if (w === 'note' || w === '注意' || w === 'info' || w === 'hint' || w === 'notice') {
    return 'info'
  }
  return 'error'
}

// 色付きの出力 (ANSI のエスケープ) を取り除く
function stripAnsi(text: string) {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\x1B\[[0-9;]*[A-Za-z]/g, '')
}

function findAhead<T>(
  lines: string[],
  start: number,
  match: (line: string) => T | null | undefined
): T | null {
  for (let j = start; j < Math.min(lines.length, start + LOOKAHEAD); j++) {
    const found = match(lines[j]!)
    if (found) return found
  }
  return null
}

export function parseCompileDiagnostics(
  text: string | null | undefined
): CodeDiagnostic[] {
  if (!text) return []
  const lines = stripAnsi(text).split(/\r\n|\r|\n/)
  const result: CodeDiagnostic[] = []
  const seen = new Set<string>()

  const push = (d: CodeDiagnostic) => {
    if (!d.message || d.line < 1) return
    const key = `${d.line}:${d.column ?? ''}:${d.message}`
    if (seen.has(key)) return
    seen.add(key)
    result.push(d)
  }

  for (let i = 0; i < lines.length && result.length < MAX_DIAGNOSTICS; i++) {
    const line = lines[i]!
    let m: RegExpMatchArray | null

    if ((m = line.match(PAREN_RE))) {
      push({
        line: Number(m[1]),
        column: Number(m[2]),
        severity: toSeverity(m[3]!),
        // dotnet は末尾にプロジェクトのパスを付ける
        message: m[4]!.replace(/\s*\[[^\]]*\]\s*$/, '').trim()
      })
      continue
    }

    if ((m = line.match(COLON_RE))) {
      const lineNo = Number(m[1])
      const column = m[2] ? Number(m[2]) : undefined
      const rest = m[3]!
      if (!rest.trim()) {
        // 位置だけの行。メッセージは数行あとの Error: の行 (gfortran、Crystal)
        const found = findAhead(lines, i + 1, (l) => l.match(TRAILING_MESSAGE_RE))
        if (found) {
          push({
            line: lineNo,
            column,
            severity: toSeverity(found[1]!),
            message: found[2]!.trim()
          })
        }
        continue
      }
      // gcc の「required from here」などの文脈の行は、空白 2 つ以上で字下げされている
      if (/^\s{2,}/.test(rest)) continue
      const sev = rest.match(SEVERITY_RE)
      push({
        line: lineNo,
        column,
        severity: sev ? toSeverity(sev[1]!) : 'error',
        message: (sev ? sev[2]! : rest).trim()
      })
      continue
    }

    if ((m = line.match(RUST_HEADER_RE))) {
      const header = m
      // 位置の行は 1、2 行あと。ない (error: aborting due to ... など) なら飛ばす
      const loc = findAhead(lines.slice(0, i + 3), i + 1, (l) =>
        l.match(RUST_LOCATION_RE)
      )
      if (loc) {
        push({
          line: Number(loc[1]),
          column: Number(loc[2]),
          severity: toSeverity(header[1]!),
          message: header[2]!.trim()
        })
      }
      continue
    }

    if ((m = line.match(PYTHON_FILE_RE))) {
      const lineNo = Number(m[1])
      // 次の File の行が来たら、そちらに任せる (トレースバックは最後の位置にだけ出す)
      let message: RegExpMatchArray | null = null
      for (let j = i + 1; j < Math.min(lines.length, i + 1 + LOOKAHEAD); j++) {
        if (PYTHON_FILE_RE.test(lines[j]!)) break
        message = lines[j]!.match(PYTHON_MESSAGE_RE)
        if (message) break
      }
      if (message) {
        push({
          line: lineNo,
          severity: /Warning/.test(message[1]!) ? 'warning' : 'error',
          message: message[2] ? `${message[1]}: ${message[2].trim()}` : message[1]!
        })
      }
      continue
    }

    if ((m = line.match(PHP_RE))) {
      push({
        line: Number(m[3]),
        severity: toSeverity(m[1]!.split(' ')[0]!),
        message: `${m[1]}: ${m[2]!.trim()}`
      })
    }
  }
  return result
}
