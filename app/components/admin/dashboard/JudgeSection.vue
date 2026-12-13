<script setup lang="ts">
import type { JudgeDashboard, StuckList } from '~/types/adminDashboard'

const props = defineProps<{
  data: JudgeDashboard
}>()

const dayjs = useDayjs()

// 経過秒は backend の now を基準にする (手元の時計のずれに左右されない)
function secondsSince(time: string | null): number | null {
  if (!time) return null
  return Math.max(0, dayjs(props.data.now).diff(dayjs(time), 'millisecond') / 1000)
}

const oldestWaitingSec = computed(() => secondsSince(props.data.queue.oldestWaitingAt))

function usage(running: number, slots: number): number {
  return slots > 0 ? Math.min(100, (running / slots) * 100) : 0
}

const stuckSections = computed<{ key: string, title: string, list: StuckList, timeLabel: string }[]>(() => [
  {
    key: 'leaseExpired',
    title: 'lease 切れ',
    list: props.data.stuck.leaseExpired,
    timeLabel: 'lease 期限'
  },
  {
    key: 'retrying',
    title: '再試行中',
    list: props.data.stuck.retrying,
    timeLabel: '更新'
  },
  {
    key: 'legacyStale',
    title: '旧ジャッジの取り残し',
    list: props.data.stuck.legacyStale,
    timeLabel: '更新'
  }
])

function submissionLink(slug: string | null, id: number): string | undefined {
  return slug ? `/contests/${slug}/submissions/${id}` : undefined
}
</script>

<template>
  <section>
    <h2 class="text-title-large mb-2">
      ジャッジ
    </h2>

    <v-alert
      v-for="(alert, i) in data.alerts"
      :key="i"
      :type="alert.level"
      density="compact"
      variant="tonal"
      class="mb-2"
      :text="alert.message"
    />
    <v-alert
      v-if="data.alerts.length === 0"
      type="success"
      density="compact"
      variant="tonal"
      class="mb-2"
      text="問題は見つかっていません。"
    />

    <h3 class="text-title-medium mt-4 mb-2">
      worker
    </h3>
    <p
      v-if="data.workers.length === 0"
      class="text-body-medium text-medium-emphasis"
    >
      worker はありません。
    </p>
    <v-row dense>
      <v-col
        v-for="worker in data.workers"
        :key="worker.id"
        cols="12"
        sm="6"
        lg="4"
      >
        <v-card
          variant="outlined"
          :class="{ 'text-medium-emphasis': !worker.alive }"
        >
          <v-card-item>
            <v-card-title class="d-flex align-center ga-2">
              <span class="text-truncate">{{ worker.hostname }}</span>
              <v-chip
                size="small"
                :color="worker.alive ? 'success' : 'error'"
                :prepend-icon="worker.alive ? 'mdi-heart-pulse' : 'mdi-heart-off'"
                :text="worker.alive ? '稼働中' : '停止'"
              />
              <v-chip
                v-if="!worker.accepting"
                size="small"
                color="warning"
                prepend-icon="mdi-pause-circle"
                text="受付停止"
              />
            </v-card-title>
            <v-card-subtitle>
              {{ worker.id }} ・ {{ worker.imageTag }}
            </v-card-subtitle>
          </v-card-item>
          <v-card-text>
            <div class="d-flex justify-space-between text-body-medium">
              <span>実行中</span>
              <span>{{ worker.running }} / {{ worker.slots }}</span>
            </div>
            <v-progress-linear
              :model-value="usage(worker.running, worker.slots)"
              :color="worker.alive ? 'primary' : 'grey'"
              height="6"
              rounded
              class="mb-2"
            />
            <div class="text-body-medium">
              heartbeat: {{ formatDuration(secondsSince(worker.heartbeatAt) ?? 0) }}前
            </div>
            <div class="text-body-medium">
              直近 1 時間のジャッジ: {{ worker.judgedLastHour.toLocaleString() }} 件
            </div>
            <div class="text-body-small text-medium-emphasis mt-1">
              {{ worker.cpuModel ?? 'CPU 不明' }}
              <template v-if="worker.benchMs != null">
                ・ bench {{ worker.benchMs }} ms
              </template>
              ・ 起動 {{ formatDate(worker.startedAt) }}
            </div>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <h3 class="text-title-medium mt-4 mb-2">
      キュー
    </h3>
    <v-row dense>
      <v-col
        cols="6"
        md="3"
      >
        <AdminDashboardStatTile
          label="ジャッジ待ち・ジャッジ中の提出"
          :value="data.queue.submissions.total"
          :hint="`lease 中 ${data.queue.submissions.leased} ・ 未取得 ${data.queue.submissions.unleased}`"
        />
      </v-col>
      <v-col
        cols="6"
        md="3"
      >
        <AdminDashboardStatTile
          label="新ジャッジ / 旧ジャッジ"
          :value="`${data.queue.submissions.byJudge.current} / ${data.queue.submissions.byJudge.legacy}`"
        />
      </v-col>
      <v-col
        cols="6"
        md="3"
      >
        <AdminDashboardStatTile
          label="コードテスト待ち"
          :value="data.queue.codeTests.total"
          :hint="data.queue.codeTests.byStatus.map(s => `${s.status} ${s.count}`).join(' ・ ')"
        />
      </v-col>
      <v-col
        cols="6"
        md="3"
      >
        <AdminDashboardStatTile
          label="最古の待ち"
          :value="oldestWaitingSec == null ? 'なし' : formatDuration(oldestWaitingSec)"
          :icon="oldestWaitingSec != null && oldestWaitingSec > 300 ? 'mdi-alert' : undefined"
          color="warning"
        />
      </v-col>
    </v-row>
    <div class="d-flex flex-wrap ga-2 mt-2">
      <v-chip
        v-for="s in data.queue.submissions.byStatus"
        :key="s.status"
        size="small"
        variant="outlined"
      >
        {{ s.status }}: {{ s.count }}
      </v-chip>
    </div>

    <h3 class="text-title-medium mt-4 mb-2">
      詰まり
    </h3>
    <v-expansion-panels
      variant="accordion"
      multiple
    >
      <v-expansion-panel
        v-for="section in stuckSections"
        :key="section.key"
        :disabled="section.list.count === 0"
      >
        <v-expansion-panel-title>
          <span class="mr-2">{{ section.title }}</span>
          <v-chip
            size="small"
            :color="section.list.count > 0 ? 'warning' : undefined"
            :text="`${section.list.count} 件`"
          />
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <p
            v-if="section.list.count > section.list.items.length"
            class="text-body-medium text-medium-emphasis mb-2"
          >
            先頭 {{ section.list.items.length }} 件
          </p>
          <v-table density="compact">
            <thead>
              <tr>
                <th>提出</th>
                <th>問題</th>
                <th>ユーザ</th>
                <th>ステータス</th>
                <th>言語</th>
                <th>worker</th>
                <th>試行</th>
                <th>{{ section.timeLabel }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in section.list.items"
                :key="item.id"
              >
                <td>
                  <NuxtLink
                    v-if="submissionLink(item.contestSlug, item.id)"
                    :to="submissionLink(item.contestSlug, item.id)"
                  >
                    #{{ item.id }}
                  </NuxtLink>
                  <span v-else>#{{ item.id }}</span>
                </td>
                <td>{{ item.contestSlug ?? '-' }} {{ item.problemPosition }}</td>
                <td>{{ item.userName ?? '-' }}</td>
                <td>{{ item.status }}</td>
                <td>{{ item.lang }}</td>
                <td>{{ item.judgeWorker ?? '-' }}</td>
                <td>{{ item.judgeAttempts }}</td>
                <td>
                  {{ formatDate(section.key === 'leaseExpired' ? item.leaseUntil : item.updatedAt) }}
                </td>
              </tr>
            </tbody>
          </v-table>
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>
  </section>
</template>
