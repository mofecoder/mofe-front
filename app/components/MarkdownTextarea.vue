<script setup lang="ts">
// Markdown を書く欄 (CodeMirror 6)。画像のアップロード (ボタン / ドラッグ＆ドロップ / 貼り付け) ができる
// アップロードが終わるとカーソル位置に ![](公開 URL) を挿入する
// v-textarea と同じ見た目にするため、v-input と v-field で囲み、クラスも v-textarea と同じものを付ける。
// v-textarea の属性 (label, rules, counter, maxlength, auto-grow, rows, variant など) はそのまま渡せる
import {
  Compartment,
  EditorState,
  Transaction,
  type Extension
} from '@codemirror/state'
import { drawSelection, EditorView, keymap } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { searchKeymap } from '@codemirror/search'
import { markdown } from '@codemirror/lang-markdown'
import { UPLOAD_ACCEPT, UPLOAD_MAX_BYTES } from '~/constants/uploads'
import { useUserStore } from '~/store/user'
import { codeLanguageDescriptions } from '~/utils/codeLanguages'
import { ImageUploadError } from '~/utils/imageSanitizer'

defineOptions({ inheritAttrs: false })

type FieldVariant = 'filled' | 'outlined' | 'plain' | 'underlined' | 'solo' | 'solo-inverted' | 'solo-filled'

const model = defineModel<string | null | undefined>({ default: '' })
const props = withDefaults(
  defineProps<{
    label?: string
    variant?: FieldVariant
    counter?: boolean | number | string
    maxlength?: number | string
    autoGrow?: boolean
    rows?: number | string
    disabled?: boolean
    readonly?: boolean
  }>(),
  { variant: 'filled', rows: 5 }
)
// rules / hint / density などは v-input にそのまま渡す。@keydown なども v-input の要素に付く
const attrs = useAttrs()

const userStore = useUserStore()
// backend の UploadPolicy と同じく writer と admin だけ
const canUpload = computed(() =>
  ['writer', 'admin'].includes(userStore.user?.role ?? '')
)
const enabled = computed(
  () => canUpload.value && !props.disabled && !props.readonly
)

const { upload } = useImageUpload()

const id = useId()
const parent = ref<HTMLElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
const dragging = ref(false)
const errors = ref<string[]>([])
const focused = ref(false)
// 一度もフォーカスしていなければ末尾に挿入する (カーソルが先頭のままなので)
let everFocused = false

const maxMb = UPLOAD_MAX_BYTES / 1024 / 1024

const text = computed({
  get: () => model.value ?? '',
  set: (value: string) => {
    model.value = value
  }
})
const length = computed(() => text.value.length)
const maxLength = computed(() => {
  if (props.maxlength != null && props.maxlength !== '') {
    return Number(props.maxlength)
  }
  if (typeof props.counter === 'number' || typeof props.counter === 'string') {
    const n = Number(props.counter)
    return Number.isFinite(n) && n > 0 ? n : undefined
  }
  return undefined
})
const hasCounter = computed(
  () => props.counter !== undefined && props.counter !== false
)
const rows = computed(() => Math.max(Number(props.rows) || 1, 1))

// maxlength を超える入力は受け付けない。ただし減らす変更 (削除など) と、外 (v-model) からの変更は通す
const maxLengthFilter = EditorState.transactionFilter.of((tr) => {
  const max = maxLength.value
  if (!max || !tr.docChanged || !tr.annotation(Transaction.userEvent)) {
    return tr
  }
  if (tr.newDoc.length <= max || tr.newDoc.length <= tr.startState.doc.length) {
    return tr
  }
  return []
})

const editableCompartment = new Compartment()
const editableExtension = (disabled: boolean): Extension =>
  disabled ? EditorView.editable.of(false) : []

const { view, reconfigure } = useCodeMirror({
  parent,
  model: text,
  readOnly: () => props.readonly || props.disabled,
  transparent: true,
  extensions: [
    markdown({ codeLanguages: codeLanguageDescriptions }),
    EditorView.lineWrapping,
    history(),
    drawSelection(),
    closeBrackets(),
    // Tab はフォーカスの移動に使うので indentWithTab は入れない。
    // Mod-Enter (空行の挿入) は、呼び出し側の Ctrl+Enter での送信とぶつかるので外す
    keymap.of([
      ...closeBracketsKeymap,
      ...defaultKeymap.filter((binding) => binding.key !== 'Mod-Enter'),
      ...historyKeymap,
      ...searchKeymap
    ]),
    maxLengthFilter,
    editableCompartment.of(editableExtension(!!props.disabled)),
    EditorView.contentAttributes.of({ 'aria-labelledby': `${id}-label` }),
    EditorView.updateListener.of((update) => {
      if (!update.focusChanged) return
      focused.value = update.view.hasFocus
      if (focused.value) everFocused = true
    }),
    EditorView.domEventHandlers({
      paste: (e) => onPaste(e),
      drop: (e) => onDrop(e)
    })
  ]
})

watch(
  () => !!props.disabled,
  (disabled) => reconfigure(editableCompartment, editableExtension(disabled))
)

// 枠の余白 (エディタの外) をクリックしてもフォーカスする
function onFieldClick() {
  const v = view.value
  if (!v || props.disabled || v.hasFocus) return
  v.focus()
}

function currentSelection(): [number, number] {
  const v = view.value
  if (!v) return [length.value, length.value]
  const docLength = v.state.doc.length
  if (!everFocused) return [docLength, docLength]
  const { from, to } = v.state.selection.main
  return [from, to]
}

// [start, end) を text で置き換え、カーソルを挿入した文字列の後ろに置く
function insertText(insert: string, [start, end]: [number, number]) {
  const v = view.value
  if (!v) return
  const docLength = v.state.doc.length
  const from = Math.min(start, docLength)
  const to = Math.min(Math.max(end, from), docLength)
  const max = maxLength.value
  if (max && docLength - (to - from) + insert.length > max) {
    errors.value.push(
      `文字数の上限 (${max} 文字) を超えるため、画像のリンクを挿入できませんでした。`
    )
    return
  }
  v.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + insert.length },
    scrollIntoView: true,
    userEvent: 'input.paste'
  })
  v.focus()
}

async function uploadFiles(files: File[]) {
  if (!enabled.value || files.length === 0 || uploading.value) return
  // アップロード中にカーソルが動いても、操作したときの位置に挿入する
  const selection = currentSelection()
  uploading.value = true
  errors.value = []
  const urls: string[] = []
  try {
    for (const file of files) {
      try {
        const uploaded = await upload(file)
        if (uploaded.url) urls.push(uploaded.url)
      } catch (e) {
        const message =
          e instanceof ImageUploadError
            ? e.message
            : '画像のアップロードに失敗しました。'
        errors.value.push(`${file.name || '画像'}: ${message}`)
      }
    }
  } finally {
    uploading.value = false
  }
  if (urls.length > 0) {
    insertText(urls.map((url) => `![](${url})`).join('\n'), selection)
  }
}

function hasFiles(e: DragEvent) {
  return e.dataTransfer?.types.includes('Files') ?? false
}

function onDragOver(e: DragEvent) {
  if (!enabled.value || !hasFiles(e)) return
  e.preventDefault()
  dragging.value = true
}

// エディタの中ではエディタのハンドラ (domEventHandlers) から、余白では外側の div から呼ばれる。
// 両方から呼ばれないように、処理したら preventDefault し、その印を見る。処理したら true を返す
function onDrop(e: DragEvent): boolean {
  dragging.value = false
  if (e.defaultPrevented) return false
  // テキストのドロップはそのままエディタに任せる
  if (!hasFiles(e)) return false
  // エディタはファイルの中身をテキストとして挿入してしまうので、アップロードできなくても止める
  e.preventDefault()
  if (enabled.value) uploadFiles(Array.from(e.dataTransfer?.files ?? []))
  return true
}

// クリップボードのテキストを優先して貼るか
// 表計算ソフトのセルのようにテキストと画像の両方を持つときはテキストとして貼る。
// ただし Finder などでファイルをコピーしたときはファイル名がテキストとして入るので、
// テキストがファイル名だけならファイルとして扱う
function prefersText(data: DataTransfer, files: File[]): boolean {
  const text = data.getData('text/plain').trim()
  if (!text) return false
  const names = new Set(files.map((f) => f.name))
  return !text
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter((line) => line)
    .every((line) => names.has(line))
}

// 画像として処理したら true を返す (false ならエディタがテキストとして貼る)
function onPaste(e: ClipboardEvent): boolean {
  if (!enabled.value || !e.clipboardData) return false
  const files = Array.from(e.clipboardData.files).filter((f) =>
    f.type.startsWith('image/')
  )
  if (files.length === 0 || prefersText(e.clipboardData, files)) return false
  e.preventDefault()
  uploadFiles(files)
  return true
}

function onFileSelected(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  // 同じファイルをもう一度選べるようにする
  input.value = ''
  uploadFiles(files)
}
</script>

<template>
  <div
    class="markdown-textarea"
    :class="{ 'markdown-textarea--dragging': dragging }"
    @dragover="onDragOver"
    @dragleave="dragging = false"
    @drop="onDrop"
  >
    <v-input
      :id="id"
      v-bind="attrs"
      :model-value="model"
      class="v-textarea v-text-field"
      :class="{
        'v-textarea--auto-grow': autoGrow,
        'markdown-textarea--auto-grow': autoGrow
      }"
      :style="{ '--markdown-textarea-rows': rows }"
      :disabled="disabled"
      :readonly="readonly"
      :focused="focused"
      :center-affix="false"
    >
      <template #default="{ isDirty, isValid }">
        <v-field
          :id="id"
          :label-id="`${id}-label`"
          :label="label"
          :variant="variant"
          :focused="focused"
          :dirty="isDirty.value"
          :active="focused || isDirty.value"
          :loading="uploading"
          :disabled="disabled"
          :error="isValid.value === false"
          :center-affix="false"
          @click="onFieldClick"
        >
          <template #default="{ props: fieldProps }">
            <div
              ref="parent"
              :class="fieldProps.class"
              class="markdown-textarea__editor"
            />
          </template>
        </v-field>
      </template>
      <template
        v-if="hasCounter"
        #details
      >
        <span />
        <v-counter
          :active="focused"
          :value="length"
          :max="maxLength"
          :disabled="disabled"
        />
      </template>
    </v-input>
    <div
      v-if="canUpload"
      class="d-flex align-center flex-wrap ga-2 mb-2"
    >
      <v-btn
        size="small"
        variant="tonal"
        prepend-icon="mdi-image-plus"
        :loading="uploading"
        :disabled="!enabled"
        @click="fileInput?.click()"
      >
        画像をアップロード（最大 {{ maxMb }} MB）
      </v-btn>
      <input
        ref="fileInput"
        type="file"
        :accept="UPLOAD_ACCEPT"
        multiple
        hidden
        @change="onFileSelected"
      >
    </div>
    <v-alert
      v-if="errors.length > 0"
      type="error"
      density="compact"
      variant="tonal"
      closable
      class="mb-2 markdown-textarea__errors"
      @click:close="errors = []"
    >
      {{ errors.join('\n') }}
    </v-alert>
  </div>
</template>

<style scoped lang="scss">
.markdown-textarea--dragging :deep(.v-field) {
  outline: 2px dashed rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.markdown-textarea__errors {
  white-space: pre-line;
}

.markdown-textarea__editor {
  // v-field__input は中央揃えの flex なので、エディタを幅いっぱいに広げる
  align-items: stretch;
  cursor: text;

  :deep(.cm-editor) {
    flex: 1 1 100%;
    min-width: 0;
    // rows 行の高さ (v-textarea と同じく 1 行 1.5em)。auto-grow なしなら固定してスクロールする
    height: calc(var(--markdown-textarea-rows) * 1.5em);
    min-height: calc(var(--markdown-textarea-rows) * 1.5em);
    // v-textarea と同じく、右下のつまみで縦に広げられるようにする (中のスクロールは .cm-scroller が行う)
    resize: vertical;
    overflow: hidden;
    font-size: inherit;
    color: inherit;
  }

  :deep(.cm-editor.cm-focused) {
    outline: none;
  }

  :deep(.cm-scroller) {
    font-family: inherit;
    line-height: 1.5;
  }

  :deep(.cm-content) {
    padding: 0;
  }

  :deep(.cm-line) {
    padding: 0;
  }
}

.markdown-textarea--auto-grow .markdown-textarea__editor :deep(.cm-editor) {
  height: auto;
  min-height: calc(var(--markdown-textarea-rows) * 1.5em);
}
</style>
