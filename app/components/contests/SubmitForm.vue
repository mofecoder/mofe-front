<script setup lang="ts">
import { tasksApi } from '~/utils/apis'
import type { ProblemDetail } from '~/types/problems'
import type { TaskDetail } from '~/types/task'
import type { Language } from '~/types/language'
import LanguageSelector from '~/components/contests/LanguageSelector.vue'
import { TLE_KNOCKOUT_HINT, TLE_KNOCKOUT_LEGACY } from '~/constants/tleKnockout'
import { INTERACTIVE_LEGACY } from '~/constants/interactive'
import { DEFAULT_MEMORY_LIMIT_MB, sourceSizeError } from '~/constants/limits'

const toast = useToast()

const props = defineProps<{
  contestSlug: string
  problem: ProblemDetail | TaskDetail
  // デバッグ提出ができる人（問題の writer、tester、コンテスト管理者）か
  canDebug?: boolean
}>()

const showDebug = computed(
  () => props.canDebug === true
)
const debug = ref(false)
const showKnockout = computed(
  () => 'position' in props.problem && props.problem.tleKnockout === true
)
const tleKnockout = ref(false)

const router = useRouter()
const tasksRepo = tasksApi()

const submitted = ref(false)
const sourceFileText = ref<string | null>(null)
const source = ref('')
const { activeLanguages, languages, findCurrentLanguage } = useLanguages()
const customMemoryLimit = computed(() =>
  (props.problem.executionMemoryLimit ?? DEFAULT_MEMORY_LIMIT_MB) !== DEFAULT_MEMORY_LIMIT_MB
)
const selectableLanguages = computed(() =>
  activeLanguages.value.filter((item) => !customMemoryLimit.value || !item.legacy)
)
const legacyMemoryLimit = computed(() =>
  customMemoryLimit.value && activeLanguages.value.some((item) => item.legacy)
)
const language = ref<Language>()
const file = ref<File>()
const error = ref<string | null>(null)

const debugDisabled = computed(() => language?.value?.legacy === true)
// 旧ジャッジは列を読まないので、デバッグ提出と同じく旧ジャッジの言語では使えない
const knockoutDisabled = debugDisabled
// 旧ジャッジは判定方式を知らないので、インタラクティブ問題には旧ジャッジの言語で提出できない
const interactiveLegacy = computed(
  () =>
    'position' in props.problem &&
    props.problem.judgeType === 'interactive' &&
    language.value?.legacy === true
)

// 前回の言語を選ぶ。
// 1. submitLang（このフォームで選んだ key。【旧】も含む）がそのまま選べればそれ
// 2. submitLang か、今までの lang（旧 innerName の cpp23_gcc:12.2.0 など）を、旧ジャッジの
//    項目を除いて key か alias で引き、その新しい言語（本人が【旧】を選んだときだけ【旧】になる）
// 3. lang がそのまま選べればそれ（新しい言語を出さないあいだの旧ジャッジの項目）
// 4. 新しい言語を選んでいたが今は出していないとき（ロールバック）は、その旧ジャッジの項目
// 5. 一覧の先頭
function initialLanguage(list: Language[]): Language | undefined {
  const submitLang = localStorage.getItem('submitLang')
  const lang = localStorage.getItem('lang')
  const selectable = (item: Language | undefined) =>
    list.find((candidate) => candidate.key === item?.key)
  const byKey = (key: string | null) =>
    key ? selectable(languages.value.find((l) => l.key === key)) : undefined
  const current = (key: string | null) =>
    key ? selectable(findCurrentLanguage(key)) : undefined
  const legacyOf = (key: string | null) =>
    key
      ? findCurrentLanguage(key)
          ?.aliases.map((a) => byKey(a.lang))
          .find((l) => l?.legacy)
      : undefined
  return (
    byKey(submitLang) ??
    current(submitLang) ??
    current(lang) ??
    byKey(lang) ??
    legacyOf(submitLang) ??
    list[0]
  )
}

onMounted(() => {
  watch(
    selectableLanguages,
    (list) => {
      if (list.some((item) => item.key === language.value?.key)) return
      language.value = initialLanguage(list)
    },
    { immediate: true }
  )
})

const readingFile = ref(false)
const fileError = ref('')
watch(file, async (value, _, onCleanup) => {
  error.value = null
  sourceFileText.value = null
  fileError.value = ''
  readingFile.value = !!value
  if (!value) return

  // 選び直しや解除の後に古い読み込みが完了しても反映しない。
  let active = true
  onCleanup(() => {
    active = false
  })
  const scratch = value.name.toLowerCase().endsWith('.sb3')
  try {
    const text = scratch
      ? await new Sb3ToCppConverter().convertFromZip(value)
      : await value.text()
    if (!active) return
    const sizeError = sourceSizeError(text)
    if (sizeError) fileError.value = sizeError
    else sourceFileText.value = text
  } catch {
    if (active) {
      fileError.value = scratch
        ? 'Scratch 3 プロジェクトを変換できませんでした。'
        : 'ファイルを読み込めませんでした。'
    }
  } finally {
    if (active) readingFile.value = false
  }
}, { flush: 'sync' })

async function submit() {
  if (!('position' in props.problem)) return
  const selected = language.value
  if (!selected || interactiveLegacy.value || !selectableLanguages.value.some((item) => item.key === selected.key)) return

  const sourceCode = file.value ? sourceFileText.value : source.value
  if (sourceCode === null || submitted.value) return
  if (!/\S/.test(sourceCode)) {
    toast.error('空のソースは提出できません。')
    return
  }
  const sizeError = sourceSizeError(sourceCode)
  if (sizeError) {
    error.value = sizeError
    return
  }
  error.value = null
  if (import.meta.client) {
    localStorage.setItem('submitLang', selected.key)
  }
  submitted.value = true
  try {
    await tasksRepo.submit(
      { contestSlug: props.contestSlug, taskSlug: props.problem.slug },
      {
        lang: selected.key,
        source: sourceCode,
        debug: showDebug.value && !debugDisabled.value && debug.value,
        tleKnockout:
          showKnockout.value && !knockoutDisabled.value && tleKnockout.value
      }
    )
    await router.push(`/contests/${props.contestSlug}/submissions/me`)
  } catch (err) {
    if (getErrorStatus(err) === 413) {
      error.value = getErrorMessage(err, 'ソースが大きすぎます。')
    } else if (getErrorStatus(err) === 425) {
      error.value = getErrorMessage(err, '提出制限により提出できません。')
    } else if (getErrorStatus(err) === 403) {
      error.value = getErrorMessage(err, '提出できません。')
    } else if (getErrorStatus(err) === 422) {
      error.value = getErrorMessage(err, 'この言語では提出できません。')
    } else {
      toast.error(`提出に失敗しました。`)
      console.error(err)
    }
    submitted.value = false
  }
}
</script>

<template>
  <v-alert
    v-if="error"
    class="mb-6"
    variant="tonal"
    type="error"
  >
    {{ error }}
  </v-alert>
  <LanguageSelector
    v-model="language"
    class="mb-4"
    select-label="提出する言語"
    :languages="selectableLanguages"
  />
  <v-alert
    v-if="legacyMemoryLimit"
    class="mb-4"
    type="info"
    variant="tonal"
    density="compact"
  >
    メモリ制限が 1024 MB 以外のため、旧ジャッジの言語は選べません。
  </v-alert>
  <v-alert
    v-if="interactiveLegacy"
    class="mb-4"
    type="warning"
    variant="tonal"
    density="compact"
  >
    {{ INTERACTIVE_LEGACY }}
  </v-alert>
  <v-file-input
    v-model="file"
    label="ソースファイルを選択"
    :loading="readingFile"
    :error-messages="fileError"
    :hint="file ? '選択したファイルの内容を提出します。選択を解除すると下書きに戻ります。' : 'ファイルを選択しない場合はエディタの内容を提出します。'"
    persistent-hint
    class="mb-3"
  />
  <ClientOnly>
    <CodeEditor
      v-if="!file"
      v-model="source"
      class="submit__editor"
      :language="language"
    />
    <CodeEditor
      v-else-if="sourceFileText !== null"
      :model-value="sourceFileText"
      class="submit__editor"
      :language="language"
      read-only
    />
  </ClientOnly>
  <v-checkbox
    v-if="showDebug"
    v-model="debug"
    label="デバッグ提出"
    density="compact"
    :disabled="debugDisabled"
    :hint="
      debugDisabled ? '旧ジャッジの言語ではデバッグ提出できません。' : 'テストケースの出力を保存（3日間）'
    "
    persistent-hint
  />
  <v-checkbox
    v-if="showKnockout"
    v-model="tleKnockout"
    label="TLE ノックアウト"
    density="compact"
    :disabled="knockoutDisabled"
    :hint="knockoutDisabled ? TLE_KNOCKOUT_LEGACY : TLE_KNOCKOUT_HINT"
    persistent-hint
  />
  <v-btn
    color="primary"
    class="mt-2"
    :loading="submitted"
    :disabled="!language || interactiveLegacy || (!!file && sourceFileText === null)"
    prepend-icon="mdi-file-upload"
    @click="submit"
  >
    提出
  </v-btn>
</template>
