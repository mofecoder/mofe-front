<script setup lang="ts">
import type { CodeTestStats } from '~/types/adminDashboard'

const props = defineProps<{
  data: CodeTestStats
}>()

const dayjs = useDayjs()

const dailyLabels = computed(() => props.data.daily.map((d) => dayjs(d.date).format('MM/DD')))
const dailySeries = computed(() => [
  { label: 'コードテスト', data: props.data.daily.map((d) => d.count) }
])

const headers = [
  { title: 'ユーザ', key: 'userName', sortable: false },
  { title: '件数', key: 'count', align: 'end' as const },
  { title: '容量', key: 'bytes', align: 'end' as const }
]
</script>

<template>
  <section>
    <h2 class="text-title-large mb-2">
      コードテスト
    </h2>
    <v-row dense>
      <v-col
        cols="6"
        md="3"
      >
        <AdminDashboardStatTile
          label="件数"
          :value="data.total"
          :hint="data.byStatus.map(s => `${s.status} ${s.count}`).join(' ・ ')"
        />
      </v-col>
      <v-col
        cols="6"
        md="3"
      >
        <AdminDashboardStatTile
          label="合計容量"
          :value="formatBytes(data.bytes.total)"
          :hint="data.unknownSourceSize > 0 ? `サイズ不明 ${data.unknownSourceSize} 件` : undefined"
        />
      </v-col>
      <v-col
        cols="6"
        md="3"
      >
        <AdminDashboardStatTile
          label="24 時間以内に期限"
          :value="data.expiringSoon"
        />
      </v-col>
      <v-col
        cols="6"
        md="3"
      >
        <AdminDashboardStatTile
          label="期限切れ"
          :value="data.expired"
          :icon="data.expired > 0 ? 'mdi-alert' : undefined"
          color="warning"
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
            日別の件数
          </v-card-title>
          <v-card-text>
            <AdminDashboardChartsBarChart
              :labels="dailyLabels"
              :series="dailySeries"
              :height="220"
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
            </template>
            <template #item.bytes="{ item }">
              {{ formatBytes(item.bytes) }}
            </template>
          </v-data-table>
        </v-card>
      </v-col>
    </v-row>
  </section>
</template>
