import type { Contest } from '~/types/contest'
import type { Problem } from '~/types/problems'
import type { Post } from '~/types/post'

export * from './Admin'
export * from './AdminDashboard'
export * from './Auth'
export * from './CodeTests'
export * from './ContestApplications'
export * from './Contests'
export * from './Editorials'
export * from './Languages'
export * from './ManageContests'
export * from './ManageProblems'
export * from './Posts'
export * from './StandingsBans'
export * from './Submissions'
export * from './Tasks'
export * from './Uploads'

export type TopResponse = {
  contests: Contest[]
  creating: Problem[] | null
  posts: Post[]
}

export const topApi = () => {
  const api = useNuxtApp().$api
  return {
    get: () => api<TopResponse>('/top')
  }
}
