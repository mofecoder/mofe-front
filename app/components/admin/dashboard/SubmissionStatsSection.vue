<script setup lang="ts">
import type { SubmissionStats } from '~/types/adminDashboard'

const props = defineProps<{
  data: SubmissionStats | null | undefined
  loading?: boolean
}>()

const hours = defineModel<number>('hours', { required: true })

const periods = [
  { title: '6 時間', value: 6 },
  { title: '24 時間', value: 24 },
  { title: '7 日', value: 168 }
]

const dayjs = useDayjs()

// ステータスごとに色を固定する (期間を変えて件数が変わっても色は変わらない)
const STATUS_COLORS: Record<string, string> = {
  AC: '#2e7d32',
  WA: '#ef6c00',
  TLE: '#f9a825',
  MLE: '#8e24aa',
  RE: '#6d4c41',
  OLE: '#00838f',
  QLE: '#3949ab',
  CE: '#546e7a',
  IE: '#c62828'
}
const OTHER_STATUS_COLOR = '#9e9e9e'

const hourlyLabels = computed(() =>
  (props.data?.hourly ?? []).map((h) =>
    dayjs(h.hour).format(hours.value > 24 ? 'MM/DD HH時' : 'HH:00')
  )
)
const hourlySeries = computed(() => [
  { label: '提出', data: (props.data?.hourly ?? []).map((h) => h.submitted) },
  { label: 'ジャッジ', data: (props.data?.hourly ?? []).map((h) => h.judged) }
])

const statusChart = computed(() => {
  const rows = props.data?.byStatus ?? []
  return {
    labels: rows.map((r) => r.status),
    data: rows.map((r) => r.count),
    colors: rows.map((r) => STATUS_COLORS[r.status] ?? OTHER_STATUS_COLOR)
  }
})

const total = computed(() => (props.data?.byStatus ?? []).reduce((a, r) => a + r.count, 0))

function percent(n: number): string {
  return total.value ? `${((n / total.value) * 100).toFixed(1)} %` : '-'
}

function seconds(sec: number | null | undefined): string {
  return sec == null ? '-' : formatDuration(sec)
}
</script>

<template>
  <section>
    <div class="d-flex align-center flex-wrap ga-2 mb-2">
      <h2 class="text-title-large">
        提出の統計
      </h2>
      <v-spacer />
      <v-btn-toggle
        v-model="hours"
        mandatory
        density="compact"
        variant="outlined"
        color="primary"
        divided
      >
        <v-btn
          v-for="p in periods"
          :key="p.value"
          :value="p.value"
          :text="p.title"
        />
      </v-btn-toggle>
    </div>

    <v-progress-linear
      v-if="loading && !data"
      indeterminate
    />
    <template v-if="data">
      <v-row dense>
        <v-col
          cols="12"
          md="8"
        >
          <v-card
            variant="outlined"
            class="h-100"
          >
            <v-card-title class="text-title-medium">
              1 時間ごとの提出数とジャッジ数
            </v-card-title>
            <v-card-text>
              <AdminDashboardChartsBarChart
                :labels="hourlyLabels"
                :series="hourlySeries"
              />
            </v-card-text>
          </v-card>
        </v-col>
        <v-col
          cols="12"
          md="4"
        >
          <v-card
            variant="outlined"
            class="h-100"
          >
            <v-card-title class="text-title-medium">
              ステータス別 (計 {{ total.toLocaleString() }} 件)
            </v-card-title>
            <v-card-text>
              <AdminDashboardChartsDoughnutChart
                v-if="total > 0"
                :labels="statusChart.labels"
                :data="statusChart.data"
                :colors="statusChart.colors"
              />
              <p
                v-else
                class="text-body-medium text-medium-emphasis"
              >
                期間内の提出はありません。
              </p>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>

      <h3 class="text-title-medium mt-4 mb-2">
        待ち時間
      </h3>
      <v-row dense>
        <v-col
          cols="6"
          md="3"
        >
          <AdminDashboardStatTile
            label="平均"
            :value="seconds(data.wait.averageSec)"
          />
        </v-col>
        <v-col
          cols="6"
          md="3"
        >
          <AdminDashboardStatTile
            label="中央値"
            :value="seconds(data.wait.p50Sec)"
          />
        </v-col>
        <v-col
          cols="6"
          md="3"
        >
          <AdminDashboardStatTile
            label="95 パーセンタイル"
            :value="seconds(data.wait.p95Sec)"
          />
        </v-col>
        <v-col
          cols="6"
          md="3"
        >
          <AdminDashboardStatTile
            label="対象の提出"
            :value="data.wait.count"
          />
        </v-col>
      </v-row>

      <v-row
        dense
        class="mt-2"
      >
        <v-col
          cols="12"
          md="6"
        >
          <v-card
            variant="outlined"
            class="h-100"
          >
            <v-card-title class="text-title-medium">
              言語別
            </v-card-title>
            <v-table density="compact">
              <thead>
                <tr>
                  <th>言語</th>
                  <th class="text-right">
                    件数
                  </th>
                  <th class="text-right">
                    割合
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in data.byLanguage"
                  :key="row.lang"
                >
                  <td>
                    {{ row.name }}
                    <v-chip
                      v-if="row.legacy"
                      size="x-small"
                      class="ml-1"
                      text="旧"
                    />
                  </td>
                  <td class="text-right">
                    {{ row.count.toLocaleString() }}
                  </td>
                  <td class="text-right">
                    {{ percent(row.count) }}
                  </td>
                </tr>
              </tbody>
            </v-table>
          </v-card>
        </v-col>
        <v-col
          cols="12"
          md="6"
        >
          <v-card
            variant="outlined"
            class="h-100"
          >
            <v-card-title class="text-title-medium">
              worker 別
            </v-card-title>
            <v-table density="compact">
              <thead>
                <tr>
                  <th>worker</th>
                  <th class="text-right">
                    件数
                  </th>
                  <th class="text-right">
                    IE
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in data.byWorker"
                  :key="row.worker ?? ''"
                >
                  <td>
                    <template v-if="row.worker">
                      {{ row.hostname ?? row.worker }}
                      <span class="text-body-small text-medium-emphasis">{{ row.worker }}</span>
                    </template>
                    <span
                      v-else
                      class="text-medium-emphasis"
                    >旧ジャッジ・ジャッジ前</span>
                  </td>
                  <td class="text-right">
                    {{ row.count.toLocaleString() }}
                  </td>
                  <td class="text-right">
                    {{ row.ie.toLocaleString() }}
                  </td>
                </tr>
              </tbody>
            </v-table>
          </v-card>
        </v-col>
      </v-row>

      <h3 class="text-title-medium mt-4 mb-2">
        最近の IE
      </h3>
      <p
        v-if="data.recentIe.length === 0"
        class="text-body-medium text-medium-emphasis"
      >
        期間内の IE はありません。
      </p>
      <v-table
        v-else
        density="compact"
      >
        <thead>
          <tr>
            <th>提出</th>
            <th>問題</th>
            <th>ユーザ</th>
            <th>言語</th>
            <th>worker</th>
            <th>試行</th>
            <th>提出時刻</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in data.recentIe"
            :key="item.id"
          >
            <td>
              <NuxtLink
                v-if="item.contestSlug"
                :to="`/contests/${item.contestSlug}/submissions/${item.id}`"
              >
                #{{ item.id }}
              </NuxtLink>
              <span v-else>#{{ item.id }}</span>
            </td>
            <td>{{ item.contestSlug ?? '-' }} {{ item.problemPosition }} {{ item.problemName }}</td>
            <td>{{ item.userName ?? '-' }}</td>
            <td>{{ item.lang }}</td>
            <td>{{ item.judgeWorker ?? '-' }}</td>
            <td>{{ item.judgeAttempts }}</td>
            <td>{{ formatDate(item.createdAt) }}</td>
          </tr>
        </tbody>
      </v-table>
    </template>
  </section>
</template>
