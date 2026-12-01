import type {
  CodeTestStats,
  JudgeDashboard,
  SubmissionStats,
  UploadStats
} from '~/types/adminDashboard'

// 管理画面のダッシュボード (v4、admin だけ)
export const adminDashboardApi = () => {
  const api = useNuxtApp().$apiV4
  return {
    judge: () => api<JudgeDashboard>('/admin/dashboard/judge'),
    submissions: ({ hours }: { hours: number }) =>
      api<SubmissionStats>('/admin/dashboard/submissions', { query: { hours } }),
    codeTests: () => api<CodeTestStats>('/admin/dashboard/code_tests'),
    uploads: () => api<UploadStats>('/admin/dashboard/uploads')
  }
}
