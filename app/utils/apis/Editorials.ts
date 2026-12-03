import type { Editorials } from '~/types/editorial'

export const editorialsApi = () => {
  const api = useNuxtApp().$apiV4
  return {
    list: (contestSlug: string) =>
      api<Editorials>(`/contests/${contestSlug}/editorials`)
  }
}
