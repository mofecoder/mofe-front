<script setup lang="ts">
import type { UploadStats } from '~/types/adminDashboard'

const props = defineProps<{
  data: UploadStats
}>()

const dayjs = useDayjs()

const dailyLabels = computed(() => props.data.daily.map((d) => dayjs(d.date).format('MM/DD')))
const countSeries = computed(() => [
  { label: 'アップロード', data: props.data.daily.map((d) => d.count) }
])
const bytesSeries = computed(() => [
  { label: '容量', data: props.data.daily.map((d) => d.bytes) }
])

function quotaPercent(bytes: number, quota: number | null): number | null {
  return quota ? Math.min(100, (bytes / quota) * 100) : null
}

function quotaColor(percent: number): string {
  if (percent >= 90) return 'error'
  if (percent >= 70) return 'warning'
  return 'primary'
}

const headers = [
  { title: 'ユーザ', key: 'userName', sortable: false },
  { title: '件数', key: 'count', align: 'end' as const },
  { title: '容量', key: 'bytes', align: 'end' as const },
  { title: '使用率', key: 'quota', sortable: false, width: '30%' }
]
</script>

<template>
  <section>
    <h2 class="text-title-large mb-2">
      画像アップロード
    </h2>
    <v-row dense>
      <v-col
        cols="6"
        md="3"
      >
        <AdminDashboardStatTile
          label="completed"
          :value="data.completed.count"
          :hint="formatBytes(data.completed.bytes)"
        />
      </v-col>
      <v-col
        cols="6"
        md="3"
      >
        <AdminDashboardStatTile
          label="pending"
          :value="data.pending"
          :icon="data.stalePending > 0 ? 'mdi-alert' : undefined"
          color="warning"
          :hint="`うち期限切れ ${data.stalePending} 件`"
        />
      </v-col>
      <v-col
        cols="6"
        md="3"
      >
        <AdminDashboardStatTile
          label="rejected"
          :value="data.rejected"
        />
      </v-col>
      <v-col
        cols="6"
        md="3"
      >
        <AdminDashboardStatTile
          label="削除済み"
          :value="data.deleted"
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
            日別の件数 (30 日)
          </v-card-title>
          <v-card-text>
            <AdminDashboardChartsBarChart
              :labels="dailyLabels"
              :series="countSeries"
              :height="200"
            />
          </v-card-text>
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
            日別の容量 (30 日)
          </v-card-title>
          <v-card-text>
            <AdminDashboardChartsLineChart
              :labels="dailyLabels"
              :series="bytesSeries"
              :height="200"
              :format-value="formatBytes"
            />
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <v-card
      variant="outlined"
      class="mt-2"
    >
      <v-card-title class="text-title-medium">
        ユーザ別
      </v-card-title>
      <v-data-table
        :headers="headers"
        :items="data.topUsers"
        item-value="userId"
        density="compact"
        :items-per-page="10"
      >
        <template #item.userName="{ item }">
          {{ item.userName ?? `#${item.userId}` }}
          <v-chip
            v-if="item.role"
            size="x-small"
            class="ml-1"
            :text="item.role"
          />
        </template>
        <template #item.bytes="{ item }">
          {{ formatBytes(item.bytes) }}
        </template>
        <template #item.quota="{ item }">
          <template v-if="quotaPercent(item.bytes, item.quotaBytes) != null">
            <div class="d-flex align-center ga-2">
              <v-progress-linear
                :model-value="quotaPercent(item.bytes, item.quotaBytes)!"
                :color="quotaColor(quotaPercent(item.bytes, item.quotaBytes)!)"
                height="6"
                rounded
              />
              <span class="text-body-small text-no-wrap">
                {{ quotaPercent(item.bytes, item.quotaBytes)!.toFixed(1) }} %
              </span>
            </div>
          </template>
          <span
            v-else
            class="text-medium-emphasis"
          >上限なし</span>
        </template>
      </v-data-table>
    </v-card>
  </section>
</template>
