import type { ContestApplicationStatus } from '~/types/contestApplication'

export const APPLICATION_STATUSES: Record<
  ContestApplicationStatus,
  { title: string, color: string, icon: string }
> = {
  pending: { title: '審査中', color: 'warning', icon: 'mdi-timer-sand' },
  approved: { title: '承認', color: 'success', icon: 'mdi-check-circle' },
  rejected: { title: '見送り', color: 'error', icon: 'mdi-close-circle' }
}
