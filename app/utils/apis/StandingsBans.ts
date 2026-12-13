import type { StandingsBan } from '~/types/standingsBan'

export const standingsBansApi = () => {
  const api = useNuxtApp().$apiV4
  const path = (slug: string) => `/contests/${slug}/standings_bans`
  return {
    list: (slug: string) => api<StandingsBan[]>(path(slug)),
    create: ({ slug, userName }: { slug: string, userName: string }) =>
      api<undefined>(path(slug), { method: 'POST', body: { userName } }),
    destroy: ({ slug, id }: { slug: string, id: number }) =>
      api<undefined>(`${path(slug)}/${id}`, { method: 'DELETE' })
  }
}
