<script setup lang="ts">
import { MergeView } from '@codemirror/merge'
import { EditorState, type Extension } from '@codemirror/state'
import { EditorView, lineNumbers } from '@codemirror/view'
import { defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { oneDark } from '@codemirror/theme-one-dark'
import { useTheme } from 'vuetify'
import { loadCodeLanguage } from '~/utils/codeLanguages'

const props = defineProps<{
  before: string
  after: string
  // 色分けに使う言語
  language?: { mime: string }
}>()

const parent = ref<HTMLElement | null>(null)
const theme = useTheme()
let merge: MergeView | null = null
// 言語の読み込みを待つ間に、次の描画が始まったりアンマウントされたりしたら、古い描画は捨てる
let renderId = 0
let unmounted = false

async function render() {
  if (!parent.value) return
  const id = ++renderId
  const language = await loadCodeLanguage(props.language?.mime)
  if (unmounted || id !== renderId || !parent.value) return
  const extensions: Extension[] = [
    codeMirrorPhrases,
    lineNumbers(),
    EditorState.readOnly.of(true),
    EditorView.editable.of(false),
    theme.current.value.dark ? oneDark : syntaxHighlighting(defaultHighlightStyle),
    language ?? []
  ]
  merge?.destroy()
  merge = new MergeView({
    parent: parent.value,
    a: { doc: props.before, extensions },
    b: { doc: props.after, extensions },
    collapseUnchanged: { margin: 3, minSize: 6 }
  })
}

onMounted(render)
onBeforeUnmount(() => {
  unmounted = true
  merge?.destroy()
  merge = null
})
watch(
  () => [props.before, props.after, props.language?.mime, theme.current.value.dark],
  render
)
</script>

<template>
  <div
    ref="parent"
    class="source-diff"
  />
</template>

<style scoped lang="scss">
.source-diff {
  :deep(.cm-mergeView) {
    border: solid 1px var(--mofe-line-strong);
    border-radius: 2px;
    font-size: 13px;
  }

  :deep(.cm-merge-a .cm-changedLine) {
    background-color: rgba(var(--v-theme-error), 0.22);
  }

  :deep(.cm-merge-b .cm-changedLine) {
    background-color: rgba(var(--v-theme-success), 0.24);
  }

  :deep(.cm-scroller) {
    font-family: 'JetBrains Mono', 'NotoSans JP', Menlo, Monaco, Consolas,
      'Courier New', monospace;
  }
}
</style>
