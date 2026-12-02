// エディタの言語 (色分け・折りたたみ・コメント記号) の対応表
// backend の languages.json の mime から引く。言語のパッケージは使うときに読み込む (言語ごとに chunk が分かれる)
//
// 言語を追加したら nuxt.config.ts の vite.optimizeDeps.include にも同じパッケージ
// (legacy なら @codemirror/legacy-modes/mode/xxx) を追加すること。
// 開発時に初めて読み込んだ依存があると Vite が事前バンドルをやり直し、chunk が食い違って
// @codemirror/state が 2 つ読み込まれる (エディタが動かなくなる) ため
import { countColumn, type Extension } from '@codemirror/state'
import {
  foldService,
  LanguageDescription,
  LanguageSupport,
  StreamLanguage,
  type StreamParser
} from '@codemirror/language'

interface CodeLanguage {
  name: string
  // Markdown のコードブロックの言語名 (小文字)
  alias: string[]
  // backend の mime
  mimes: string[]
  load: () => Promise<LanguageSupport>
}

function indentOf(text: string, tabSize: number) {
  return countColumn(text, tabSize, text.search(/\S/))
}

// legacy の言語は構文木がないので、インデントで折りたたむ
// 行より深くインデントされた次の行から、そのブロックの最後の行までを畳む (end や } の行は残る)
const indentFold = foldService.of((state, lineStart) => {
  const line = state.doc.lineAt(lineStart)
  if (!line.text.trim()) return null
  const indent = indentOf(line.text, state.tabSize)
  let last = line.number
  for (let n = line.number + 1; n <= state.doc.lines; n++) {
    const next = state.doc.line(n).text
    if (!next.trim()) continue
    if (indentOf(next, state.tabSize) <= indent) break
    last = n
  }
  if (last === line.number) return null
  return { from: line.to, to: state.doc.line(last).to }
})

function legacy(
  parser: () => Promise<StreamParser<unknown>>,
  // mode にない languageData (コメント記号など) を補う
  data?: Record<string, unknown>
) {
  return async () => {
    const language = StreamLanguage.define(await parser())
    return new LanguageSupport(language, [
      indentFold,
      data ? language.data.of(data) : []
    ])
  }
}

const languages: CodeLanguage[] = [
  {
    name: 'C++',
    alias: ['cpp', 'c++', 'cc', 'cxx', 'hpp', 'c', 'h'],
    mimes: ['text/x-c++src', 'text/x-csrc'],
    load: async () => (await import('@codemirror/lang-cpp')).cpp()
  },
  {
    name: 'Java',
    alias: ['java'],
    mimes: ['text/x-java'],
    load: async () => (await import('@codemirror/lang-java')).java()
  },
  {
    name: 'Python',
    alias: ['python', 'py', 'python3', 'pypy'],
    mimes: ['text/x-python'],
    load: async () => (await import('@codemirror/lang-python')).python()
  },
  {
    name: 'Go',
    alias: ['go', 'golang'],
    mimes: ['text/x-go'],
    load: async () => (await import('@codemirror/lang-go')).go()
  },
  {
    name: 'Rust',
    alias: ['rust', 'rs'],
    mimes: ['text/x-rustsrc'],
    load: async () => (await import('@codemirror/lang-rust')).rust()
  },
  {
    // 提出は <?php から始まるので、HTML の中に PHP を書く形式のまま使う
    name: 'PHP',
    alias: ['php'],
    mimes: ['application/x-httpd-php'],
    load: async () => (await import('@codemirror/lang-php')).php()
  },
  {
    name: 'JavaScript',
    alias: ['javascript', 'js', 'mjs', 'node'],
    mimes: ['text/javascript'],
    load: async () =>
      (await import('@codemirror/lang-javascript')).javascript()
  },
  {
    name: 'TypeScript',
    alias: ['typescript', 'ts'],
    mimes: ['text/typescript'],
    load: async () =>
      (await import('@codemirror/lang-javascript')).javascript({
        typescript: true
      })
  },
  {
    name: 'C#',
    alias: ['csharp', 'cs', 'c#'],
    mimes: ['text/x-csharp'],
    load: legacy(
      async () => (await import('@codemirror/legacy-modes/mode/clike')).csharp
    )
  },
  {
    // backend の mime は今は text/plain なので、提出では使われない (Markdown のコードブロック用)
    name: 'Kotlin',
    alias: ['kotlin', 'kt'],
    mimes: ['text/x-kotlin'],
    load: legacy(
      async () => (await import('@codemirror/legacy-modes/mode/clike')).kotlin
    )
  },
  {
    name: 'Swift',
    alias: ['swift'],
    mimes: ['text/x-swift'],
    load: legacy(
      async () => (await import('@codemirror/legacy-modes/mode/swift')).swift
    )
  },
  {
    name: 'Ruby',
    alias: ['ruby', 'rb'],
    mimes: ['text/x-ruby'],
    load: legacy(
      async () => (await import('@codemirror/legacy-modes/mode/ruby')).ruby
    )
  },
  {
    name: 'Fortran',
    alias: ['fortran', 'f90', 'f'],
    mimes: ['text/x-fortran'],
    load: legacy(
      async () =>
        (await import('@codemirror/legacy-modes/mode/fortran')).fortran,
      // fortran の mode はコメント記号を持たない
      { commentTokens: { line: '!' } }
    )
  },
  {
    name: 'Crystal',
    alias: ['crystal', 'cr'],
    mimes: ['text/x-crystal'],
    load: legacy(
      async () =>
        (await import('@codemirror/legacy-modes/mode/crystal')).crystal
    )
  },
  {
    name: 'Perl',
    alias: ['perl', 'pl'],
    mimes: ['text/x-perl'],
    load: legacy(
      async () => (await import('@codemirror/legacy-modes/mode/perl')).perl
    )
  },
  {
    name: 'Shell',
    alias: ['bash', 'sh', 'shell', 'zsh'],
    mimes: ['text/x-sh'],
    load: legacy(
      async () => (await import('@codemirror/legacy-modes/mode/shell')).shell
    )
  }
]

// 同じ言語を何度も作らないように、読み込んだ結果を使い回す
const cache = new Map<CodeLanguage, Promise<LanguageSupport>>()
function load(language: CodeLanguage) {
  let promise = cache.get(language)
  if (!promise) {
    promise = language.load()
    // 読み込みに失敗したら次はやり直す
    promise.catch(() => cache.delete(language))
    cache.set(language, promise)
  }
  return promise
}

// mime の言語を読み込む。対応していない mime (text/plain、text/x-zig など) は null
export function loadCodeLanguage(
  mime: string | undefined
): Promise<Extension> | null {
  const language = mime && languages.find((l) => l.mimes.includes(mime))
  return language ? load(language) : null
}

// Markdown のコードブロックの色分け用
export const codeLanguageDescriptions = languages.map((language) =>
  LanguageDescription.of({
    name: language.name,
    alias: language.alias,
    load: () => load(language)
  })
)
