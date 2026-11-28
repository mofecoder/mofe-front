import type { Language } from '~/types/language'

export const languagesApi = () => {
  const api = useNuxtApp().$api
  return {
    list: () => api<Language[]>('/languages')
  }
}
