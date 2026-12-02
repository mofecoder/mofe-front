<script setup lang="ts">
// ソースコードのエディタ (CodeMirror 6)
import { Compartment, EditorState, type Extension } from '@codemirror/state'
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
import type { Language } from '~/types/language'
import { loadCodeLanguage } from '~/utils/codeLanguages'

const props = defineProps<{
  modelValue: string
  readOnly?: boolean
  autoHeight?: boolean
  // 色分けなどの言語に使う
  language?: Pick<Language, 'mime'>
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

const { reconfigure } = useCodeMirror({
  parent,
  model,
  readOnly: () => props.readOnly,
  extensions: [
    lineNumbers(),
    foldGutter(),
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
