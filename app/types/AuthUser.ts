export interface AuthUser {
  id: number
  email: string
  name: string
  provider: string
  uid: string
  allowPasswordChange: boolean
  role: string
  managesContests: boolean
  managesProblems: boolean
  atcoderId: string | null
  writerRequestCode: string | null
}
