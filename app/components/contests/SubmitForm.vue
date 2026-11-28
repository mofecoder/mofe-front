<script setup lang="ts">
import { tasksApi } from '~/utils/apis'
import type { ProblemDetail } from '~/types/problems'
import type { TaskDetail } from '~/types/task'
import type { Language } from '~/types/language'

const props = defineProps<{
  contestSlug: string
  problem: ProblemDetail | TaskDetail
  // デバッグ提出ができる人（問題の writer、tester、コンテスト管理者）か
  canDebug?: boolean
}>()

const config = useRuntimeConfig()
const showDebug = computed(
  () => props.canDebug === true && config.public.debugSubmission === true
)
const debug = ref(false)

const router = useRouter()
const tasksRepo = tasksApi()

const submitted = ref(false)
const sourceFileText = ref<string | null>(null)
const source = ref('')
const { activeLanguages, languages, findCurrentLanguage } = useLanguages()
const language = ref<Language | null>(null)
const error = ref<string | null>(null)

const selectableLanguages = computed(() =>
  activeLanguages.value.map((lang) => ({
    title: lang.name,
    value: lang
  }))
)

// 旧ジャッジの言語（S8b）は出力を保存しないので、デバッグ提出できない
const debugDisabled = computed(() => language.value?.legacy === true)

// 前回の言語を選ぶ（S8b）。
// 1. submitLang（このフォームで選んだ key。【旧】も含む）がそのまま選べればそれ
// 2. submitLang か、今までの lang（旧 innerName の cpp23_gcc:12.2.0 など）を、旧ジャッジの
//    項目を除いて key か alias で引き、その新しい言語（本人が【旧】を選んだときだけ【旧】になる）
// 3. lang がそのまま選べればそれ（新しい言語を出さないあいだの旧ジャッジの項目）
// 4. 新しい言語を選んでいたが今は出していないとき（ロールバック）は、その旧ジャッジの項目
// 5. 一覧の先頭
function initialLanguage(list: Language[]): Language {
  const submitLang = localStorage.getItem('submitLang')
  const lang = localStorage.getItem('lang')
  const active = (l: Language | undefined) => (l?.active ? l : undefined)
  const byKey = (key: string | null) =>
    key ? active(languages.value.find((l) => l.key === key)) : undefined
  const current = (key: string | null) =>
    key ? active(findCurrentLanguage(key)) : undefined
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
    list[0]!
  )
}

onMounted(() => {
  watch(
    activeLanguages,
    (list) => {
      if (language.value || list.length === 0) return
      language.value = initialLanguage(list)
    },
    { immediate: true }
  )
})

function langFilter(value: string, queryText: string) {
  function toHalf(str: string): string {
    const offset = 'Ａ'.charCodeAt(0) - 'A'.charCodeAt(0)
    return str.replace(/[Ａ-Ｚａ-ｚ０-９]/g, (s) =>
      String.fromCharCode(s.charCodeAt(0) - offset)
    )
  }

  return value.toLowerCase().includes(toHalf(queryText).toLowerCase())
}

function onFileInputChange(file: File) {
  const reader = new FileReader()
  reader.onload = () => {
    if (file.name.endsWith('.sb3')) {
      const converter = new Sb3ToCppConverter()
      converter
        .convertFromZip(file)
        .then((text) => {
          sourceFileText.value = text
        })
        .catch((e) => {
          alert(`Scratch3 プロジェクトを変換中にエラーが発生しました\n${e}`)
        })
    } else {
      sourceFileText.value = reader.result?.toString() || null
    }
  }

  reader.readAsText(file)
}

async function submit() {
  if (!('position' in props.problem)) return

  const sourceCode = source.value || sourceFileText.value || ''
  if (!/\S/.test(sourceCode)) {
    alert('空のソースは提出できません。')
    return
  }
  if (import.meta.client) {
    localStorage.setItem('submitLang', language.value!.key)
  }
  submitted.value = true
  try {
    await tasksRepo.submit(
      { contestSlug: props.contestSlug, taskSlug: props.problem.slug },
      {
        lang: language.value!.key,
        source: sourceCode,
        debug: showDebug.value && !debugDisabled.value && debug.value
      }
    )
    await router.push(`/contests/${props.contestSlug}/submissions/me`)
  } catch (err) {
    if (getErrorStatus(err) === 425) {
      error.value = getErrorMessage(err, '提出制限により提出できません。')
    } else if (getErrorStatus(err) === 403) {
      error.value = getErrorMessage(err, '提出できません。')
    } else if (getErrorStatus(err) === 422) {
      error.value = getErrorMessage(err, 'この言語では提出できません。')
    } else {
      alert(`提出に失敗しました。`)
      console.error(err)
    }
    submitted.value = false
  }
}
</script>

<template>
  <v-alert v-if="error" class="mb-6" variant="tonal" type="error">{{
    error
  }}</v-alert>
  <div class="submit-head justify-start">
    <v-autocomplete
      v-model="language"
      class="submit-head__select"
      :items="selectableLanguages"
      label="提出する言語"
      :custom-filter="langFilter"
      hide-details
      variant="outlined"
      density="compact"
    />
    <v-tooltip
      v-if="language"
      location="top"
      :text="`&quot;${language.name}&quot; のコンパイル・実行コマンド等の情報`"
    >
      <template #activator="{ props: p }">
        <v-btn
          icon="mdi-information-outline"
          v-bind="p"
          variant="text"
          target="_blank"
          :to="`/languages?lang=${language.key}`"
        />
      </template>
    </v-tooltip>
  </div>
  <ClientOnly>
    <CodeEditor v-model="source" class="submit__editor" :language="language" />
  </ClientOnly>
  <v-file-input label="ソースファイルを選択" @change="onFileInputChange" />
  <v-checkbox
    v-if="showDebug"
    v-model="debug"
    label="デバッグ提出（各テストケースの出力を3日間保存）"
    density="compact"
    :disabled="debugDisabled"
    :hint="
      debugDisabled ? '旧ジャッジの言語ではデバッグ提出できません。' : undefined
    "
    :persistent-hint="debugDisabled"
    :hide-details="!debugDisabled"
  />
  <v-btn
    color="primary"
    class="mt-2"
    :loading="submitted"
    :disabled="!language"
    prepend-icon="mdi-file-upload"
    @click="submit"
  >
    提出
  </v-btn>
</template>

<style scoped lang="scss">
.submit-head {
  display: flex;

  &__title {
    display: flex;
    align-items: center;
    font-size: 1.45rem;
    font-weight: bold;
    margin-right: 1rem;
  }

  &__select {
    max-width: 20em;
  }
}

.p-tooltip {
  order: 1;
  &-0 {
    order: 0;
  }
}
</style>
