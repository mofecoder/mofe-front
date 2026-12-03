import type { Clarification } from '~/types/clarification'
import { useContestStore } from '~/store/contest'

/**
 * コンテストのお知らせ。質問 (clarification) の一種として取得したものから絞り込む。
 * 閉じたバナーの id は、コンテストごとに localStorage へ保存する。
 */
export function useAnnouncements(contestName: MaybeRefOrGetter<string | undefined>) {
  const { clarifications } = storeToRefs(useContestStore())

  const announcements = computed<Clarification[]>(() =>
    (clarifications.value ?? []).filter((c) => c.kind === 'announcement')
  )

  // コンテストが決まっていないときは null (読み込みも保存もしない)
  const dismissedKey = computed(() => {
    const name = toValue(contestName)
    return name ? `${name}_announcements_dismissed` : null
  })
  const dismissed = ref<number[]>([])
  const load = (key: string | null) => {
    dismissed.value = key ? JSON.parse(localStorage.getItem(key) ?? '[]') : []
  }
  // localStorage はクライアントだけなので、マウントの後に読み込み、コンテストが変わったら読み直す
  onMounted(() => {
    watch(dismissedKey, load, { immediate: true })
  })

  function dismiss(id: number) {
    dismissed.value = [...dismissed.value, id]
    if (dismissedKey.value) {
      localStorage.setItem(dismissedKey.value, JSON.stringify(dismissed.value))
    }
  }

  const unread = computed(() =>
    announcements.value.filter((c) => !dismissed.value.includes(c.id))
  )

  return { announcements, unread, dismiss }
}
