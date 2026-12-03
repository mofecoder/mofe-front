<script lang="ts" setup>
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

// 自動更新は誰でも使える。管理者は 5 秒、それ以外は 30 秒おき (サーバーの負荷を抑えるため)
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
      <v-sheet v-if="!standings">
        <h2 class="my-4">
          順位表
        </h2>
        <v-skeleton-loader type="heading, table-thead, table-row@8" />
      </v-sheet>
      <template v-else>
        <v-alert
          v-if="standingData?.frozen"
          type="warning"
          variant="tonal"
          class="mt-4"
          icon="mdi-snowflake"
          title="順位表は凍結中です"
          text="凍結が始まった後の提出は反映されていません。? は、凍結後に提出された数です。"
        />
        <v-alert
          v-else-if="contest.frozen"
          type="info"
          variant="tonal"
          class="mt-4"
          icon="mdi-snowflake-melt"
          title="順位表は凍結中です"
          text="参加者には凍結後の提出が反映されない順位表が表示されています。あなたには凍結されていない順位表が表示されています。"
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
          :mode="contest.standingsMode"
          :team="contest.allowTeamRegistration"
          :exclude-open="
            contest.allowOpenRegistration && contest.registrationRestriction
          "
          :submissions-path="submissionsPath"
          @reload="reload"
        />
      </template>
      <div class="d-flex align-center mt-4">
        <v-btn
          variant="outlined"
          :color="isActive ? 'secondary' : 'default'"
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
