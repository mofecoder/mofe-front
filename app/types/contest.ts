import type { Task } from '~/types/task'
import type { Task as ManageProblem } from '~/types/contestAdmin'

export interface Contest {
  slug: string
  name: string
  kind: 'normal' | 'private'
  startAt: string
  endAt: string
}

export interface ManageContest extends Contest {
  canEdit: boolean
}

export interface ContestDetail extends Contest {
  tasks?: Task[]
  description: string
  penaltyTime: number
  isWriterOrTester: boolean
  registered: { name: string | null, open: boolean } | null
  editorial: string | null
  writtenTasks: {
    slug: string
    id: number
    role: 'admin' | 'writer' | 'tester'
  }[]
  isAdmin: boolean
  standingsMode: 'icpc' | 'atcoder'
  registrationRestriction: boolean
  allowOpenRegistration: boolean
  allowTeamRegistration: boolean
  freezeMinutes: number | null
  unfreezeAt: string | null
  frozen: boolean
  hasEditorials: boolean
}

export interface ContestDetailManage extends ContestDetail {
  tasks: ManageProblem[]
  admins: string[]
  officialMode: boolean
  closedPassword: string
}

export interface ContestCreateParam extends Contest {
  description: string
  penaltyTime: number
  standingsMode: 'icpc' | 'atcoder'
  officialMode?: boolean
}

export interface ContestEditParam {
  name?: string
  kind?: Contest['kind']
  startAt?: string
  endAt?: string
  description?: string
  penaltyTime?: number
  editorialUrl?: string
  officialMode?: boolean
  standingsMode?: 'icpc' | 'atcoder'
  closedPassword?: string
  allowTeamRegistration?: boolean
  allowOpenRegistration?: boolean
  freezeMinutes?: number | null
  unfreezeAt?: string | null
}

export interface AddAdminsResult {
  added: string[]
  errors: { userName: string, error: string }[]
}
