export interface User {
  id: number
  name: string
  role: 'admin' | 'writer' | 'member'
  createdAt: string
  writerRequestCode: string | null
  currentSignInAt: string
  atcoderId: string | null
  atcoderRating: number | null
}

// レーティング更新の進捗 (GET/POST /users/update_rating)
export interface RatingUpdateStatus {
  running: boolean
  current: number
  total: number
  failed: number
  startedAt: string | null
  finishedAt: string | null
}
