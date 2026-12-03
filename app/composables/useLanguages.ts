import type { Language } from '~/types/language'
import { languagesApi } from '~/utils/apis'

// 提出の lang から引いた表示用の情報
export interface LanguageView {
  // 表示名。alias（過去の lang）ならそのときの名前
  name: string
  mime: string
  // 今の言語（alias なら持ち主の言語）
  language: Language
}

// 言語一覧（GET /api/languages）。1回取得したら同じものを使い回す
export function useLanguages() {
  const { data } = useAsyncData('languages', () => languagesApi().list(), {
    getCachedData: (key, nuxtApp) =>
      nuxtApp.payload.data[key] ?? nuxtApp.static.data[key]
  })

  const languages = computed<Language[]>(() => data.value ?? [])
  const activeLanguages = computed(() =>
    languages.value.filter((l) => l.active)
  )
  const languageGroups = computed(() => {
    const groups = new Map<string, string>()
    for (const { group, groupName } of languages.value) {
      if (group && !groups.has(group)) groups.set(group, groupName)
    }
    return Array.from(groups, ([key, name]) => ({ key, name }))
  })

  // key か alias で引く
  const findLanguage = (lang: string): LanguageView | undefined => {
    const byKey = languages.value.find((l) => l.key === lang)
    if (byKey) return { name: byKey.name, mime: byKey.mime, language: byKey }
    for (const l of languages.value) {
      const alias = l.aliases.find((a) => a.lang === lang)
      if (alias) return { name: alias.name, mime: l.mime, language: l }
    }
    return undefined
  }

  // 旧ジャッジの項目（legacy）を除いて、key か alias で引く。前回の旧 innerName
  // （cpp23_gcc:12.2.0 など）を新しい言語に読み替えるため
  const findCurrentLanguage = (lang: string): Language | undefined =>
    languages.value.find(
      (l) =>
        !l.legacy &&
        (l.key === lang || l.aliases.some((a) => a.lang === lang))
    )

  return { languages, activeLanguages, languageGroups, findLanguage, findCurrentLanguage }
}
