import { useUserStore } from '~/store/user'

export function useManageLinks() {
  const userStore = useUserStore()

  return computed(() => {
    const user = userStore.user
    if (!user || userStore.isAdmin) return []

    const links = [
      user.managesContests
        ? { title: 'コンテスト管理', icon: 'mdi-application-cog', to: '/manage/contests' }
        : { title: 'コンテスト申請', icon: 'mdi-clipboard-text-outline', to: '/manage/contests/applications' }
    ]
    if (user.managesProblems) {
      links.push({ title: '問題管理', icon: 'mdi-text-box-multiple-outline', to: '/manage/problems' })
    }
    return links
  })
}
