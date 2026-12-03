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

  const dismissedKey = computed(() => `${toValue(contestName)}_announcements_dismissed`)
  const dismissed = ref<number[]>([])
  onMounted(() => {
    dismissed.value = JSON.parse(localStorage.getItem(dismissedKey.value) ?? '[]')
  })

  function dismiss(id: number) {
    dismissed.value = [...dismissed.value, id]
    localStorage.setItem(dismissedKey.value, JSON.stringify(dismissed.value))
  }

  const unread = computed(() =>
    announcements.value.filter((c) => !dismissed.value.includes(c.id))
  )

  return { announcements, unread, dismiss }
}
