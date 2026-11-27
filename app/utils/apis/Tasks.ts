import type { TaskDetail } from '~/types/task'

export const tasksApi = () => {
  const api = useNuxtApp().$api
  return {
    get: (p: { contestSlug: string; taskSlug: string }) =>
      api<TaskDetail>(`/contests/${p.contestSlug}/tasks/${p.taskSlug}`),
    // ソースコードはそのまま text/plain で送る
    submit: (
      p: { contestSlug: string; taskSlug: string },
      body: { lang: string; source: string; debug?: boolean }
    ) =>
      api<unknown>(`/contests/${p.contestSlug}/tasks/${p.taskSlug}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        // debug: デバッグ提出（各テストケースの出力を3日間保存する。問題の writer などだけ）
        query: { lang: body.lang, debug: body.debug ? 1 : undefined },
        body: body.source
      })
  }
}
