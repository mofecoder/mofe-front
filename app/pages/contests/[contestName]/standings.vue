<script lang="ts" setup>
import type { Standing } from '~/types/standings'
import { contestsApi } from '~/utils/apis'

definePageMeta({
  layout: 'contest'
})

const { contest, contestName, updateContest } = useContest()
const dayjs = useDayjs()

useHead(() => ({
  title: `順位表 - ${contest.value?.name}`,
  titleTemplate: null
}))

const banTarget = ref<Standing['user'] | null>(null)
watch(contestName, () => {
  banTarget.value = null
})

const closedMode = ref(false)
const teamMode = ref(false)
const frozenView = ref(false)
const sortColumn = ref<string | null>(null)
const sortOrder = ref<'asc' | 'desc' | null>(null)
const contestsRepo = contestsApi()
const query = computed(() => ({
  excludeOpen: closedMode.value,
  teamOnly: teamMode.value,
  frozenView: frozenView.value,
  sortColumn: sortColumn.value,
  order: sortOrder.value
}))
// key に条件を含めて、条件が変わったら再取得する
const {
  data: standingData,
  status,
  refresh
} = await useAsyncData(
  () => `standings:${contestName.value}:${JSON.stringify(query.value)}`,
  () => contestsRepo.standings(contestName.value!, query.value),
  { lazy: true }
)
// 凍結が始まった・解除されたことを反映するため、コンテストも読み直す (質問は読み直さない)
const reload = () => Promise.all([refresh(), updateContest(false)])

const problems = computed(() => standingData.value?.problems || [])
const standings = computed(() => standingData.value?.standings)

const showSubmissions = computed(() =>
  contest.value
    ? dayjs(contest.value.endAt).isBefore(dayjs()) ||
    contest.value.isWriterOrTester
    : false
)
const submissionsPath = computed(() =>
  showSubmissions.value && contest.value
    ? `/contests/${contest.value.slug}/submissions`
    : null
)

const { pause, resume, isActive } = useIntervalFn(
  async () => {
    await reload()
  },
  computed(() => (contest.value?.isAdmin ? 5000 : 30000)),
  { immediate: false }
)
</script>

<template>
  <div>
    <v-no-ssr v-if="contest">
      <v-card v-if="!standings">
        <v-card-title>順位表</v-card-title>
        <v-card-text>
          <v-skeleton-loader type="table-thead, table-row@8" />
        </v-card-text>
      </v-card>
      <template v-else>
        <v-alert
          v-if="standingData?.frozen"
          type="warning"
          variant="tonal"
          class="mt-4"
          icon="mdi-snowflake"
          title="順位表は凍結中です"
          text="凍結後の提出は反映されていません。? は、凍結後に提出された数です。"
        />
        <v-alert
          v-else-if="contest.frozen"
          type="info"
          variant="tonal"
          class="mt-4"
          icon="mdi-snowflake-melt"
          title="参加者に対する順位表は凍結中です"
          text="凍結されていない順位表を表示しています。"
        />
        <v-switch
          v-if="contest.frozen && contest.isWriterOrTester"
          v-model="frozenView"
          label="参加者と同じ凍結表示で見る"
          color="primary"
          density="compact"
          hide-details
        />
        <ContestsStandingsTable
          v-model:closed-mode="closedMode"
          v-model:team-mode="teamMode"
          v-model:sort-column="sortColumn"
          v-model:sort-order="sortOrder"
          :loading="status === 'pending'"
          :problems="problems"
          :standings="standings"
          :can-ban="contest.isAdmin"
          :mode="contest.standingsMode"
          :team="contest.allowTeamRegistration"
          :exclude-open="
            contest.allowOpenRegistration && contest.registrationRestriction
          "
          :submissions-path="submissionsPath"
          @ban="banTarget = $event"
          @reload="reload"
        />
        <ContestsStandingsBanDialog
          v-if="contest.isAdmin && banTarget"
          :slug="contest.slug"
          :user="banTarget"
          @close="banTarget = null"
          @reload="reload"
        />
      </template>
      <div class="d-flex align-center mt-4">
        <v-btn
          variant="outlined"
          :color="isActive ? 'secondary' : undefined"
          @click="isActive ? pause() : resume()"
        >
          自動更新：{{ isActive ? '有効' : '無効' }}
        </v-btn>
        <span class="ml-3 text-body-small text-medium-emphasis">
          {{ contest.isAdmin ? 5 : 30 }} 秒ごとに更新します
        </span>
      </div>
    </v-no-ssr>
  </div>
</template>

<style scoped></style>
