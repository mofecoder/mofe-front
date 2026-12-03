<script lang="ts" setup>
import { ref } from 'vue'
import { useDisplay } from 'vuetify'
import { useContestStore } from '~/store/contest'
import { useUserStore } from '~/store/user'

const contestStore = useContestStore()
const userStore = useUserStore()
const dayjs = useDayjs()
const drawer = ref<boolean | null>(null)

const { contest, contestName, updateContest } = useContest(true)
await updateContest()

const { user } = storeToRefs(userStore)

const contestTime = computed(() => {
  const start = dayjs(contest.value!.startAt)
  const end = dayjs(contest.value!.endAt)

  if (start.isSame(end, 'day')) {
    return [start.format('YYYY/MM/DD (dd) HH:mm') + ' - ' + end.format('HH:mm')]
  } else {
    return [
      start.format('YYYY/MM/DD (dd) HH:mm') + ' - ',
      end.format('YYYY/MM/DD (dd) HH:mm')
    ]
  }
})

const unreadClarifications = computed<number>((oldValue) => {
  if (!contest.value) {
    return oldValue || 0
  }
  if (!contestStore.clarifications || !import.meta.client) {
    return 0
  }
  const key = `${contest.value.slug}_clar`
  let read = localStorage.getItem(key)
  if (read == null) {
    read = dayjs().toISOString()
    localStorage.setItem(key, read)
  }
  return contestStore.clarifications.filter((clar) =>
    dayjs(clar.updatedAt).isAfter(read!)
  ).length
})

const newClarifications = ref(false)
watch(unreadClarifications, (value, oldValue) => {
  if (oldValue < value) {
    newClarifications.value = true
  }
  if (value === 0) {
    newClarifications.value = false
  }
})

const { announcements } = useAnnouncements(() => contest.value?.slug)
const notification = useBrowserNotification()
const newAnnouncement = ref(false)
// 最初に読み込んだ分は新着にしない。2 回目以降の取得で増えた分だけを知らせる
let knownAnnouncementIds: Set<number> | null = null
watch(announcements, (list) => {
  if (!contestStore.clarifications) return
  const added = knownAnnouncementIds
    ? list.filter((a) => !knownAnnouncementIds!.has(a.id))
    : []
  knownAnnouncementIds = new Set(list.map((a) => a.id))
  if (added.length === 0) return
  newAnnouncement.value = true
  notification.notify('お知らせ', added[0]!.question)
})
watch(() => contest.value?.slug, () => {
  knownAnnouncementIds = null
})

const { lgAndUp: desktop } = useDisplay()
const opened = ref(['Problems'])
const role = computed(() => {
  if (!user.value || !contest.value) return ''
  if (user.value.role === 'admin') return 'Admin'
  if (contest.value.isAdmin) return 'Manager'
  if (contest.value.isWriterOrTester) return 'W/T'
  if (contest.value.registered) return 'Contestant'
  return ''
})
</script>

<template>
  <v-app>
    <nuxt-loading-indicator />
    <v-app-bar
      color="contest-header"
      class="contest-header"
      flat
    >
      <template #prepend>
        <v-app-bar-nav-icon
          variant="text"
          aria-label="メニューを開く"
          class="d-lg-none contest-header__nav-icon"
          @click.stop="drawer = !drawer"
        >
          <v-icon icon="mdi-menu" />
        </v-app-bar-nav-icon>
      </template>
      <template v-if="contest">
        <v-btn
          icon="mdi-tea"
          aria-label="トップへ"
          to="/"
        />
        <v-app-bar-title class="contest-header__title">
          {{ contest.name }}
        </v-app-bar-title>
        <EnvironmentChip class="ml-4 mr-2 d-none d-sm-flex" />
        <div class="contest-header__info ml-4 d-none d-xl-block">
          <div class="contest-header__info__title">
            コンテスト日時
          </div>
          <div
            v-for="text in contestTime"
            :key="text"
          >
            {{ text }}
          </div>
        </div>
      </template>
      <v-spacer />
      <ClientOnly v-if="contest">
        <ContestsContestCountdown
          class="mr-2 contest-header__countdown"
          :start-at="contest.startAt"
          :end-at="contest.endAt"
        />
      </ClientOnly>
      <template #append>
        <ToolbarUser :role="role" />
      </template>
    </v-app-bar>
    <v-navigation-drawer
      v-model="drawer"
      :rail="desktop"
      expand-on-hover
      width="350"
    >
      <ContestsContestSidebar
        v-if="contest && contestName"
        v-model:opened="opened"
        :contest="contest"
        :contest-name="contestName"
        :unread-clarifications="unreadClarifications"
        :is-team-registration="contest.registered?.name != null"
      />
    </v-navigation-drawer>
    <v-main>
      <v-container>
        <ContestsClarificationsAnnouncementBanner
          v-if="contest"
          :contest-name="contest.slug"
        />
        <slot />
        <v-snackbar
          v-model="newClarifications"
          location="bottom right"
          color="info"
          :timeout="-1"
          close-on-back
          close-on-content-click
        >
          質問が更新されました！
        </v-snackbar>
        <v-snackbar
          v-model="newAnnouncement"
          location="bottom right"
          color="warning"
          :timeout="-1"
          close-on-back
          close-on-content-click
        >
          新しいお知らせがあります！
        </v-snackbar>
      </v-container>
    </v-main>
  </v-app>
</template>

<style lang="scss">
.contest-header {
  &__title {
    font-size: 1.5rem;
    // 長いコンテスト名は省略して、右側 (残り時間・ユーザー) を押し出さないようにする
    flex: 0 1 auto;
    min-width: 0;
    max-width: 40vw;
  }

  &__countdown {
    min-width: 7.5em;
  }

  &__contest-name-link {
    padding-left: 24px;
    color: inherit !important;
    text-decoration: inherit !important;
  }

  &__user-name {
    color: white;
    font-size: 1.2rem;
    align-self: center;
    text-decoration: none;
  }

  &__info {
    font-size: 0.9rem;

    &__title {
      font-size: 0.7rem;
    }
  }
}
</style>
