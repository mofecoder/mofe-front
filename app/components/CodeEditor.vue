<script setup lang="ts">
// ソースコードのエディタ (CodeMirror 6)
import {
  Compartment,
  EditorState,
  type Extension,
  type Text
} from '@codemirror/state'
import { drawSelection, keymap, lineNumbers } from '@codemirror/view'
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab
} from '@codemirror/commands'
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput
} from '@codemirror/language'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search'
import {
  lintGutter,
  lintKeymap,
  setDiagnostics,
  type Diagnostic
} from '@codemirror/lint'
import type { CodeDiagnostic } from '~/types/codeDiagnostic'
import type { Language } from '~/types/language'
import { loadCodeLanguage } from '~/utils/codeLanguages'

const props = defineProps<{
  modelValue: string
  readOnly?: boolean
  autoHeight?: boolean
  // 色分けなどの言語に使う
  language?: Pick<Language, 'mime'>
  // 行に出すメッセージ (コンパイルエラーなど)。編集するとマークは位置に追従する
  diagnostics?: CodeDiagnostic[]
}>()
const emits = defineEmits<{
  'update:modelValue': [value: string]
}>()

const parent = ref<HTMLElement | null>(null)
const model = computed({
  get: () => props.modelValue ?? '',
  set: (value: string) => emits('update:modelValue', value)
})

const languageCompartment = new Compartment()

const { view, reconfigure } = useCodeMirror({
  parent,
  model,
  readOnly: () => props.readOnly,
  extensions: [
    lineNumbers(),
    foldGutter(),
    lintGutter(),
    history(),
    drawSelection(),
    indentOnInput(),
    bracketMatching(),
    closeBrackets(),
    highlightSelectionMatches(),
    EditorState.tabSize.of(2),
    // コメントの切り替え (Mod-/) は defaultKeymap に入っている。記号は言語の commentTokens から取る
    keymap.of([
      ...closeBracketsKeymap,
      ...defaultKeymap,
      ...historyKeymap,
      ...searchKeymap,
      ...foldKeymap,
      ...lintKeymap,
      indentWithTab
    ]),
    languageCompartment.of([])
  ]
})

// 対応していない言語や、読み込みに失敗したときは色分けなし
async function resolveLanguage(mime: string | undefined): Promise<Extension> {
  const promise = loadCodeLanguage(mime)
  if (!promise) return []
  try {
    return await promise
  } catch {
    return []
  }
}

// 読み込み中に別の言語に切り替わったら、古い結果は捨てる
let loadId = 0
watch(
  () => props.language?.mime,
  async (mime) => {
    // エディタはクライアントでだけ作るので、SSR では読み込まない
    if (import.meta.server) return
    const id = ++loadId
    const extension = await resolveLanguage(mime)
    if (id !== loadId) return
    reconfigure(languageCompartment, extension)
  },
  { immediate: true }
)

// 行と列を位置に変える。範囲外の行は捨て、範囲は行末までにする
function toDiagnostics(doc: Text, list: CodeDiagnostic[]): Diagnostic[] {
  const result: Diagnostic[] = []
  for (const d of list) {
    if (d.line < 1 || d.line > doc.lines) continue
    const line = doc.line(d.line)
    // 列がなければ、行の最初の空白でない文字から
    const from = d.column
      ? Math.min(line.from + d.column - 1, line.to)
      : line.from + Math.max(line.text.search(/\S/), 0)
    result.push({
      from,
      to: line.to,
      severity: d.severity,
      message: d.message
    })
  }
  return result
}

watch(
  [view, () => props.diagnostics],
  ([v, list]) => {
    if (!v) return
    v.dispatch(setDiagnostics(v.state, toDiagnostics(v.state.doc, list ?? [])))
  }
)
</script>

<template>
  <div
    ref="parent"
    class="code-editor"
    :class="{ 'code-editor--auto-height': autoHeight }"
  />
</template>

<style scoped lang="scss">
.code-editor {
  height: 24.1em;

  &--auto-height {
    height: auto;
  }

  :deep(.cm-editor) {
    height: 100%;
    border: solid 1px darkgray;
    border-radius: 2px;
    font-size: 13px;
  }

  // CodeMirror 既定のフォーカス時の点線の枠は、マウスで触ったときは出さない (CodeMirror 5 のときと同じ)。
  // キーボードで移動してきたとき (:focus-visible) は、どこにいるか分かるよう枠を出す
  :deep(.cm-editor.cm-focused) {
    outline: none;
  }

  :deep(.cm-editor.cm-focused:has(.cm-content:focus-visible)) {
    outline: 2px solid rgb(var(--v-theme-primary));
    outline-offset: 1px;
  }

  :deep(.cm-editor .cm-scroller) {
    font-family: 'JetBrains Mono', 'NotoSans JP', Menlo, Monaco, Consolas,
      'Courier New', monospace;
  }

  // 読み取り専用ではカーソルを出さない (検索パネルを使えるように、editable は false にしない)
  :deep(.cm-readonly .cm-cursorLayer) {
    display: none;
  }
}
</style>
