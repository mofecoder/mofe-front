import {
  Annotation,
  Compartment,
  EditorState,
  type Extension
} from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import {
  defaultHighlightStyle,
  syntaxHighlighting
} from '@codemirror/language'
import { oneDark, oneDarkHighlightStyle } from '@codemirror/theme-one-dark'
import { useTheme } from 'vuetify'

export interface UseCodeMirrorOptions {
  // EditorView を入れる要素
  parent: Ref<HTMLElement | null>
  // 内容。編集すると set され、外から変えるとエディタに反映する
  model: Ref<string>
  // 作るときに渡す固定の拡張。後から切り替えるものは Compartment.of([]) で入れておき、reconfigure で変える
  extensions: Extension[]
  readOnly?: MaybeRefOrGetter<boolean | undefined>
  // true なら背景を付けず (周りの v-field などに任せる)、ダークでは色分けだけ oneDark にする
  transparent?: boolean
}

// 検索パネルや折りたたみなどの表示文字列
export const codeMirrorPhrases = EditorState.phrases.of({
  '$ unchanged lines': '変更のない $ 行',
  'Find': '検索',
  'Replace': '置換',
  'next': '次へ',
  'previous': '前へ',
  'all': 'すべて選択',
  'match case': '大文字と小文字を区別',
  'regexp': '正規表現',
  'by word': '単語単位',
  'replace': '置換',
  'replace all': 'すべて置換',
  'close': '閉じる',
  'current match': '現在の一致',
  'on line': '行',
  'replaced $ matches': '$ 件を置換しました',
  'replaced match on line $': '$ 行目を置換しました',
  'Go to line': '行へ移動',
  'go': '移動',
  'Fold line': '折りたたむ',
  'Unfold line': '展開する',
  'folded code': '折りたたまれたコード',
  'unfold': '展開する',
  'Diagnostics': 'エラー',
  'No diagnostics': 'エラーはありません',
  'Control character': '制御文字'
})

// 外 (model) からの変更で起きた transaction。model へ書き戻さないための目印
const fromModel = Annotation.define<boolean>()

// CRLF と CR を LF にそろえる (CM6 の doc は常に LF で持つため)
function normalizeNewlines(text: string) {
  return text.replace(/\r\n?/g, '\n')
}

// CodeEditor と MarkdownTextarea の共通部分。EditorView を作って v-model と同期させる
// SSR では何もしない (onMounted はクライアントでだけ呼ばれる)
export function useCodeMirror(options: UseCodeMirrorOptions) {
  const { parent, model, extensions, readOnly, transparent } = options
  const view = shallowRef<EditorView | null>(null)
  const theme = useTheme()

  const readOnlyCompartment = new Compartment()
  const themeCompartment = new Compartment()
  // view を作る前に reconfigure されたもの。作ったあとにまとめて反映する
  const pending = new Map<Compartment, Extension>()

  const readOnlyExtension = (value: boolean): Extension =>
    value
      ? [
          EditorState.readOnly.of(true),
          // カーソルを CSS で隠すための目印
          EditorView.editorAttributes.of({ class: 'cm-readonly' }),
          // スマートフォンでキーボードを出さない
          EditorView.contentAttributes.of({ inputmode: 'none' })
        ]
      : []

  const themeExtension = (dark: boolean): Extension => {
    if (!dark) return syntaxHighlighting(defaultHighlightStyle)
    if (transparent) {
      return [
        EditorView.theme({}, { dark: true }),
        syntaxHighlighting(oneDarkHighlightStyle)
      ]
    }
    return oneDark
  }

  const isDark = () => theme.current.value.dark

  function reconfigure(compartment: Compartment, extension: Extension) {
    if (!view.value) {
      pending.set(compartment, extension)
      return
    }
    view.value.dispatch({ effects: compartment.reconfigure(extension) })
  }

  onMounted(() => {
    if (!parent.value) return
    const v = new EditorView({
      parent: parent.value,
      state: EditorState.create({
        doc: model.value,
        extensions: [
          ...extensions,
          codeMirrorPhrases,
          readOnlyCompartment.of(readOnlyExtension(!!toValue(readOnly))),
          themeCompartment.of(themeExtension(isDark())),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged) return
            if (update.transactions.some((tr) => tr.annotation(fromModel))) {
              return
            }
            model.value = update.state.doc.toString()
          })
        ]
      })
    })
    view.value = v
    if (pending.size > 0) {
      v.dispatch({
        effects: [...pending].map(([c, ext]) => c.reconfigure(ext))
      })
      pending.clear()
    }
  })

  onBeforeUnmount(() => {
    view.value?.destroy()
    view.value = null
  })

  watch(model, (value) => {
    const v = view.value
    if (!v) return
    const text = normalizeNewlines(value ?? '')
    if (text === v.state.doc.toString()) return
    v.dispatch({
      changes: { from: 0, to: v.state.doc.length, insert: text },
      annotations: fromModel.of(true)
    })
  })

  watch(
    () => !!toValue(readOnly),
    (value) => reconfigure(readOnlyCompartment, readOnlyExtension(value))
  )
  watch(isDark, (dark) => reconfigure(themeCompartment, themeExtension(dark)))

  return { view, reconfigure }
}
