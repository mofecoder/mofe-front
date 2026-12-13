<script setup lang="ts">
import { contestsApi } from '~/utils/apis'
import { useUserStore } from '~/store/user'
import { formatDate } from '~/utils/formatting'

definePageMeta({
  layout: 'contest'
})

const { contest, contestName, clarifications, updateClarifications } =
  useContest()

await updateClarifications(true)
useHead(() => ({
  title: `質問・お知らせ - ${contest.value?.name}`
}))

const toast = useToast()
const { confirm } = useConfirm()
const { announcements } = useAnnouncements(contestName)
const notification = useBrowserNotification()
const questions = computed(() =>
  (clarifications.value ?? []).filter((c) => c.kind === 'question')
)
const announcementFlag = ref(false)
const contestsRepo = contestsApi()
const editingId = ref<number | null>(null)
const questionFlag = ref(false)

const answer = (id: number) => {
  editingId.value = id
}

const closeAnswer = async (reload: boolean) => {
  if (reload) {
    await updateClarifications(true)
  }
  editingId.value = null
}

const question = () => {
  questionFlag.value = true
}

const submitQuestion = async (task: string | null, content: string) => {
  try {
    await contestsRepo.createClarification(contestName.value!, {
      clarification: { task, question: content }
    })
    await updateClarifications(true)
    questionFlag.value = false
  } catch (e) {
    toast.error(getErrorMessage(e, '質問を送信できませんでした。'))
  }
}

const postAnnouncement = async (task: string | null, content: string) => {
  try {
    await contestsRepo.createClarification(contestName.value!, {
      clarification: { task, question: content, kind: 'announcement' }
    })
    await updateClarifications(true)
    announcementFlag.value = false
  } catch (e) {
    toast.error(getErrorMessage(e, 'お知らせを投稿できませんでした。'))
  }
}

const removeAnnouncement = async (id: number) => {
  const ok = await confirm({
    title: 'お知らせを削除しますか？',
    text: '参加者の画面からも消えます。',
    color: 'error',
    confirmText: '削除'
  })
  if (!ok) return
  try {
    await contestsRepo.deleteClarification({ slug: contestName.value!, id })
    await updateClarifications(true)
  } catch (e) {
    toast.error(getErrorMessage(e, 'お知らせを削除できませんでした。'))
  }
}

const closeQuestion = () => {
  questionFlag.value = false
}

const { user } = storeToRefs(useUserStore())
</script>

<template>
  <v-card
    :loading="!clarifications"
    flat
    density="comfortable"
  >
    <v-card-title>質問・お知らせ</v-card-title>
    <v-card-text
      v-if="contest"
    >
      <template v-if="announcements.length">
        <v-card
          v-for="announcement in announcements"
          :key="`announcement-${announcement.id}`"
          class="mb-6"
          color="info"
          variant="tonal"
        >
          <v-card-title class="d-flex align-center">
            <v-icon
              icon="mdi-bullhorn"
              class="mr-2"
            />
            お知らせ
            <NuxtLink
              v-if="announcement.task"
              :to="`/contests/${contestName}/tasks/${announcement.task.slug}`"
              class="ml-2 text-decoration-none text-high-emphasis"
            >
              ({{ announcement.task.position }} - {{ announcement.task.name }})
            </NuxtLink>
            <v-spacer />
            <v-btn
              v-if="contest.isAdmin"
              icon="mdi-delete"
              variant="text"
              size="small"
              aria-label="お知らせを削除"
              @click="removeAnnouncement(announcement.id)"
            />
          </v-card-title>
          <v-card-text>
            <div class="text-pre-wrap text-body-large">
              {{ announcement.question }}
            </div>
            <div class="text-medium-emphasis mt-4 text-body-medium">
              投稿日時：{{ formatDate(announcement.createdAt) }}
            </div>
          </v-card-text>
        </v-card>
      </template>
      <v-switch
        v-if="notification.supported"
        :model-value="notification.enabled.value"
        label="新しいお知らせをブラウザの通知で受け取る"
        color="primary"
        density="compact"
        hide-details
        class="mb-4"
        @update:model-value="notification.setEnabled(!!$event)"
      />
      <template v-if="questions.length">
        <template v-for="clar in questions">
          <v-alert
            v-if="clar.publish && !clar.answer"
            :key="clar.id"
            variant="tonal"
            icon="mdi-bell"
            type="warning"
            class="mb-6"
          >
            <template
              v-if="clar.task"
              #title
            >
              <NuxtLink
                v-if="clar.task"
                :to="`/contests/${contestName}/tasks/${clar.task.slug}`"
                class="text-decoration-none text-high-emphasis"
                append
              >
                {{ clar.task!.position }} - {{ clar.task!.name }}
              </NuxtLink>
            </template>
            <template #text>
              <div class="text-pre-wrap text-body-large">
                {{ clar.question }}
              </div>
              <div class="text-medium-emphasis mt-4 text-body-medium">
                投稿日時：{{ formatDate(clar.createdAt) }}
                <br>
                更新日時：{{ formatDate(clar.updatedAt) }}
              </div>
              <v-btn
                v-if="clar.canAnswer"
                class="mt-4"
                color="orange-lighten-3"
                @click="answer(clar.id)"
              >
                編集・回答する
              </v-btn>
            </template>
          </v-alert>
          <v-card
            v-else
            :key="`${clar.id}_c`"
            class="mb-6"
          >
            <template
              v-if="clar.task"
              #title
            >
              <NuxtLink
                v-if="clar.task"
                :to="`/contests/${contestName}/tasks/${clar.task.slug}`"
                class="mt-4 text-decoration-none text-high-emphasis"
                append
              >
                {{ clar.task!.position }} - {{ clar.task!.name }}
              </NuxtLink>
            </template>
            <template #text>
              <v-timeline
                align="start"
                side="end"
                class="clar-timeline"
                density="comfortable"
              >
                <v-timeline-item
                  :dot-color="clar.answer ? 'green' : 'grey'"
                  hide-opposite
                  size="small"
                  width="100%"
                >
                  <div class="text-title-large font-weight-bold">
                    <div>
                      {{ clar.user }}
                    </div>
                    <div class="text-body-large flex-shrink-0">
                      {{ formatDate(clar.createdAt) }}
                    </div>
                  </div>
                  <div class="text-pre-wrap text-body-large mt-2">
                    {{ clar.question }}
                  </div>
                </v-timeline-item>
                <v-timeline-item
                  v-if="clar.answer"
                  dot-color="primary"
                  hide-opposite
                  size="small"
                  width="100%"
                >
                  <div class="text-title-large font-weight-bold">
                    <div>回答</div>
                    <div class="text-body-large flex-shrink-0">
                      {{ formatDate(clar.updatedAt) }}
                    </div>
                  </div>
                  <div class="text-pre-wrap text-body-large mt-2">
                    {{ clar.answer }}
                  </div>
                </v-timeline-item>
              </v-timeline>
            </template>
            <template
              v-if="clar.canAnswer"
              #actions
            >
              <v-btn
                v-if="clar.canAnswer"
                variant="tonal"
                color="green"
                :prepend-icon="
                  clar.answer != null ? 'mdi-comment-edit-outline' : 'mdi-reply'
                "
                @click="answer(clar.id)"
              >
                {{ clar.answer != null ? '回答を編集' : '回答する' }}
              </v-btn>
            </template>
          </v-card>
        </template>
      </template>
      <v-alert
        v-else
        type="success"
        variant="tonal"
        text="質問はありません"
      />

      <ContestsClarificationsAnnouncementModal
        :tasks="contest.tasks!"
        :value="announcementFlag"
        @submit="postAnnouncement"
        @close="announcementFlag = false"
      />

      <ContestsClarificationsQuestionModal
        :tasks="contest.tasks!"
        :value="questionFlag"
        @submit="submitQuestion"
        @close="closeQuestion"
      />
      <ContestsClarificationsAnswerModal
        v-if="editingId !== null"
        :contest-slug="contest.slug"
        :clarification-id="editingId"
        @close="closeAnswer"
      />
      <v-btn
        v-if="user"
        variant="elevated"
        class="mt-4"
        color="primary"
        @click="question"
      >
        質問する
      </v-btn>
      <v-btn
        v-if="contest.isAdmin"
        variant="elevated"
        class="mt-4 ml-2"
        color="info"
        prepend-icon="mdi-bullhorn"
        @click="announcementFlag = true"
      >
        お知らせを投稿する
      </v-btn>
    </v-card-text>
  </v-card>
</template>

<style scoped lang="scss">
.clar-timeline {
  grid-template-columns: 0 min-content auto !important;
}
</style>
