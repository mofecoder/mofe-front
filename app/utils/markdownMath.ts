import type MarkdownIt from 'markdown-it'

// $...$ は従来から行をまたぐと描画されないので、1 行に限る。
// ` を含むものは、数式でない $ がコードを挟んでいる可能性があるので除く
const DISPLAY_MATH = /\$\$(?:\\[^`]|[^\\`$])+\$\$/y
const INLINE_MATH = /\$(?:\\[^`\n]|[^\\`$\n])+\$/y

/**
 * 数式内の \ が Markdown に消費されていた頃の書き方 (\\{ や \\\\) を、本来の LaTeX に直す。
 * \\& は aligned などの改行と区別できないので対象外
 */
function normalizeLegacyEscapes(tex: string): string {
  return tex.replace(/\\\\(\\\\|[{}|,;:!_%#])|\\[^]/g, (escape, next?: string) => {
    if (!next) return escape
    return next === '\\\\' ? next : `\\${next}`
  })
}

/** 数式の範囲を Markdown として処理せず、KaTeX に渡すためにそのまま出力する markdown-it のプラグイン */
export function markdownMath(md: MarkdownIt) {
  md.inline.ruler.before('escape', 'math', (state, silent) => {
    for (const pattern of [DISPLAY_MATH, INLINE_MATH]) {
      pattern.lastIndex = state.pos
      const math = pattern.exec(state.src)?.[0]
      if (!math || state.pos + math.length > state.posMax) continue
      if (!silent) {
        state.push('text', '', 0).content = normalizeLegacyEscapes(math)
      }
      state.pos += math.length
      return true
    }
    return false
  })
}
