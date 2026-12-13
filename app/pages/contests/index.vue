<script setup lang="ts">
import type { Duration } from 'dayjs/plugin/duration'
import { definePageMeta } from '#imports'
import { contestsApi } from '~/utils/apis'
import type { Contest } from '~/types/contest'

definePageMeta({
  layout: 'top'
})

const contestsRepo = contestsApi()
const { data } = await useAsyncData('contests', () => contestsRepo.list())
const dayjs = useDayjs()

const formatDuration = (duration: Duration) => {
  const hours = Math.floor(duration.asHours())
  const minutes = duration.minutes()
  if (minutes === 0) return `${hours}時間`
  return `${hours}時間${('00' + minutes).slice(-2)}分`
}

const transform = (value: Contest[] | undefined) => {
  if (!value) return []
  return value.map((contest) => {
    const start = dayjs(contest.startAt)
    const end = dayjs(contest.endAt)
    const duration = dayjs.duration(end.diff(start))
    return {
      title: contest.name,
      props: {
        to: `/contests/${contest.slug}`,
        subtitle:
          `${formatDate(start, false)} - ` +
          `${formatDate(end, false)} (${formatDuration(duration)})`
      }
    }
  })
}
const left = [
  { key: 'inProgress', title: '開催中のコンテスト', empty: '開催中のコンテストはありません' },
  { key: 'permanent', title: '常設コンテスト', empty: '常設コンテストはありません' },
  { key: 'future', title: '予定されたコンテスト', empty: '予定されたコンテストはありません' }
] as const
const right = [
  { key: 'past', title: '過去のコンテスト', empty: '過去のコンテストはありません' }
] as const
</script>

<template>
  <v-container class="pa-0">
    <v-row>
      <v-col
        v-for="(column, i) in [left, right]"
        :key="i"
        cols="12"
        lg="6"
      >
        <template
          v-for="section in column"
          :key="section.key"
        >
          <h4 class="mt-3 mb-2">
            {{ section.title }}
          </h4>
          <v-list
            v-if="data?.[section.key]?.length"
            nav
            lines="two"
            density="compact"
            :items="transform(data?.[section.key])"
          />
          <p
            v-else
            class="d-flex align-center ga-2 py-2 text-body-small text-medium-emphasis"
          >
            <v-icon
              icon="mdi-calendar-blank-outline"
              size="20"
              aria-hidden="true"
            />
            {{ section.empty }}
          </p>
        </template>
      </v-col>
    </v-row>
  </v-container>
</template>
