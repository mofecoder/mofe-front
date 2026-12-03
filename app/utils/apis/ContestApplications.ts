import type {
  ContestApplication,
  ContestApplicationDetail,
  ContestApplicationParams,
  ContestApplicationStatus
} from '~/types/contestApplication'

export const contestApplicationsApi = () => {
  const api = useNuxtApp().$apiV4
  return {
    list: (status?: ContestApplicationStatus) =>
      api<ContestApplication[]>('/contest_applications', { query: { status } }),
    get: (id: number) =>
      api<ContestApplicationDetail>(`/contest_applications/${id}`),
    create: (params: ContestApplicationParams) =>
      api<ContestApplicationDetail>('/contest_applications', {
        method: 'POST',
        body: { contestApplication: params }
      }),
    withdraw: (id: number) =>
      api<unknown>(`/contest_applications/${id}`, { method: 'DELETE' }),
    approve: (id: number, comment: string) =>
      api<ContestApplicationDetail>(`/contest_applications/${id}/approve`, {
        method: 'POST',
        body: { comment }
      }),
    reject: (id: number, comment: string) =>
      api<ContestApplicationDetail>(`/contest_applications/${id}/reject`, {
        method: 'POST',
        body: { comment }
      })
  }
}
