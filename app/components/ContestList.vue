<script setup lang="ts">
import { formatDate } from '~/utils/formatting'
import type { Contest } from '~/types/contest'

const dayjs = useDayjs()

defineProps<{
  contests: Contest[] | null
}>()

const checkStatus = (contest: Contest) => {
  const startAt = dayjs(contest.startAt)
  const endAt = dayjs(contest.endAt)

  if (startAt.isAfter(Date())) return 'future'
  if (endAt.isBefore(Date())) return 'ended'
  return 'ongoing'
}
</script>

<template>
  <v-container class="pa-0">
    <template v-if="contests">
      <v-list
        lines="two"
        nav
        density="comfortable"
      >
        <v-list-subheader>コンテスト一覧</v-list-subheader>
        <v-list-item
          v-for="contest in contests"
          :key="contest.slug"
          :to="`/contests/${contest.slug}`"
        >
          <template #title>
            {{ contest.name }}
          </template>
          <template #subtitle>
            {{ formatDate(contest.startAt, false) }} -
            {{ formatDate(contest.endAt, false) }}
          </template>
          <template #prepend>
            <v-chip
              v-if="checkStatus(contest) === 'ongoing'"
              color="accepted"
              variant="tonal"
              class="me-3"
              label
            >
              開催中
            </v-chip>
            <v-chip
              v-else-if="checkStatus(contest) === 'future'"
              color="tester"
              variant="tonal"
              class="me-3"
              label
            >
              予定
            </v-chip>
            <v-chip
              v-else
              color="on-surface"
              variant="tonal"
              class="me-3"
              label
            >
              終了
            </v-chip>
          </template>
        </v-list-item>
      </v-list>
    </template>
    <template v-else>
      <v-list lines="two">
        <v-skeleton-loader
          v-for="i in 10"
          :key="i"
          type="list-item-avatar-two-line"
        />
      </v-list>
    </template>
  </v-container>
</template>

<style scoped lang="scss"></style>
