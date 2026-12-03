import type { SubmissionSource } from '~/types/submissions'

export const submissionsApi = () => {
  const api = useNuxtApp().$apiV4
  return {
    source: (id: number) => api<SubmissionSource>(`/submissions/${id}/source`)
  }
}
