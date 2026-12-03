export type ContestApplicationStatus = 'pending' | 'approved' | 'rejected'

export interface ContestApplication {
  id: number
  name: string
  slug: string
  kind: 'normal' | 'private'
  status: ContestApplicationStatus
  startAt: string
  endAt: string
  createdAt: string
  reviewedAt: string | null
  applicant: string
}

export interface ContestApplicationDetail extends ContestApplication {
  description: string | null
  message: string | null
  reviewComment: string | null
  admins: string[]
  contestSlug: string | null
}

export interface ContestApplicationParams {
  name: string
  slug: string
  description: string
  startAt: string
  endAt: string
  message: string
  adminNames: string[]
}
