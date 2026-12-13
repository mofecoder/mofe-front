<script lang="ts" setup>
import { useUserStore } from '~/store/user'
import { contestsApi } from '~/utils/apis'

const route = useRoute()
const dayjs = useDayjs()

definePageMeta({
  layout: 'contest'
})

const { contest, updateContest } = useContest()

useHead(() => ({
  title: contest.value?.name
}))

const userStore = useUserStore()

const penaltyTime = computed(() => {
  const pena = contest.value?.penaltyTime
  if (!pena) return 'なし'
  return pena % 60
    ? `${Math.ceil(pena / 60)} 分 ${pena % 60} 秒`
    : `${pena / 60} 分`
})

const subtitle = computed(() => {
  const penalty = `ペナルティ：${penaltyTime.value}`
  if (contest.value?.kind === 'private')
    return `プライベートコンテスト / ${penalty}`
  return penalty
})

const contestEnded = computed(() => {
  return dayjs(contest.value?.endAt).isBefore(dayjs())
})

const isAdmin = computed(() => {
  return contest.value?.isAdmin || false
})

const isWriter = computed(() =>
  contest.value ? contest.value.writtenTasks.length > 0 : null
)

const contestSlug = computed(() => contest.value?.slug)

const router = useRouter()
const contestsRepo = contestsApi()

const registerLoading = ref(false)

const message = ref<{
  title: string
  text: string
  color: 'error' | 'success' | 'warning' | 'info'
} | null>(null)

const { confirm } = useConfirm()
const unregister = async () => {
  const ok = await confirm({
    title: '参加登録を取り消しますか？',
    text: '取り消すと、問題の閲覧や提出ができなくなります。',
    color: 'error',
    confirmText: '取り消す'
  })
  if (!ok) return
  try {
    const res = await contestsRepo.unregister(contestSlug.value!)
    const messageRes = res?.message
    message.value = {
      title: '参加登録を取り消しました',
      text: messageRes ?? '',
      color: messageRes ? 'info' : 'success'
    }
  } catch (error) {
    console.error(error)
    const text = getErrorMessage(error, '')
    message.value = {
      title: '参加登録の取り消しに失敗しました',
      text,
      color: 'error'
    }
    registerLoading.value = false
    return
  }

  await updateContest()
}

// request は参加登録 API を呼ぶ関数。チーム登録ではメッセージが返ることがある
const registerInner = async (request: () => Promise<unknown>) => {
  if (!storeToRefs(userStore).user.value) {
    await router.push({
      path: '/auth/signin',
      query: { redirect: route.path }
    })
    return
  }

  registerLoading.value = true
  let response: unknown
  try {
    response = await request()
  } catch (error) {
    const text = getErrorMessage(error, '')
    message.value = {
      title: '参加登録に失敗しました',
      text,
      color: 'error'
    }
    registerLoading.value = false
    return
  }
  const messageRes =
    response && typeof response === 'object' && 'message' in response
      ? String(response.message ?? '')
      : ''
  message.value = {
    title: '参加登録しました',
    text: messageRes,
    color: messageRes ? 'warning' : 'success'
  }
  await updateContest()
  registerLoading.value = false
}

const register = async (password?: string, open?: boolean) => {
  await registerInner(() =>
    contestsRepo.register(contestSlug.value!, { password, open })
  )
}

const teamRegister = async (
  name: string,
  passphrase: string,
  password?: string,
  open?: boolean
) => {
  await registerInner(() =>
    contestsRepo.teamRegister(contestSlug.value!, {
      name,
      passphrase,
      password,
      open
    })
  )
}
</script>

<template>
  <v-card
    flat
    :loading="!contest"
  >
    <v-alert
      v-if="message"
      variant="tonal"
      :type="message.color"
      density="comfortable"
      class="mb-4"
    >
      <template #title>
        {{ message.title }}
      </template>
      {{ message.text }}
    </v-alert>
    <template v-if="contest">
      <v-card-title>
        {{ contest.name }}
      </v-card-title>
      <v-card-subtitle>{{ subtitle }}</v-card-subtitle>
      <v-card-text class="contest-card">
        <template v-if="contestEnded || isWriter || isAdmin" />
        <ContestsRegisterForm
          v-else
          class="mb-6"
          :allow-open="contest.allowOpenRegistration"
          :registered="contest.registered"
          :allow-team="contest.allowTeamRegistration"
          :restriction="contest.registrationRestriction"
          :loading="registerLoading"
          @individual="register"
          @team="teamRegister"
          @unregister="unregister"
        />
        <div
          v-if="isAdmin"
          class="d-flex flex-wrap ga-2 mb-4"
        >
          <v-btn
            color="action-purple"
            :to="`/manage/contests/${contestSlug}`"
            prepend-icon="mdi-application-edit"
          >
            コンテストの編集画面へ
          </v-btn>
          <v-btn
            color="secondary"
            :to="`/contests/${contestSlug}/projection`"
            prepend-icon="mdi-projector-screen"
          >
            投影用順位表
          </v-btn>
          <v-btn
            v-if="contestEnded && contest.frozen"
            color="primary"
            :to="`/contests/${contestSlug}/resolver`"
            prepend-icon="mdi-presentation-play"
          >
            順位表開示
          </v-btn>
        </div>
        <MarkdownContent
          class="contest-card__description"
          :markdown="contest.description"
        />
      </v-card-text>
    </template>
  </v-card>
</template>

<style scoped lang="scss">
@use '@/styles/markdown';
.contest-card__description {
  @include markdown.markdown();
}
</style>
