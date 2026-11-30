import type { RatingUpdateStatus, User } from '~/types/adminUser'

export const adminApi = () => {
  const api = useNuxtApp().$api
  return {
    users: () => api<User[]>('/users'),
    updateUserRole: (id: number, body: Pick<User, 'role'>) =>
      api<unknown>(`/users/${id}/update_admin`, { method: 'PATCH', body }),
    // 更新を開始する (更新中なら 409)。開始時点の進捗を返す
    updateRating: () =>
      api<RatingUpdateStatus>('/users/update_rating', { method: 'POST' }),
    ratingUpdateStatus: () =>
      api<RatingUpdateStatus>('/users/update_rating')
  }
}
