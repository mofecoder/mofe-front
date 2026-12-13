<script setup lang="ts">
import { contestApplicationsApi } from '~/utils/apis'
import { APPLICATION_STATUSES } from '~/constants/contestApplication'
import { useUserStore } from '~/store/user'
import { formatDate } from '~/utils/formatting'

definePageMeta({
  middleware: 'authenticated',
  layout: 'top'
})

useHead({ title: 'コンテスト開催の申請' })

const isAdmin = computed(() => useUserStore().isAdmin)
const repo = contestApplicationsApi()
const { data: applications } = await useAsyncData('manage:contest-applications', () =>
  repo.list()
)

const headers = computed(() => [
  { title: 'コンテスト名', key: 'name' },
  ...(isAdmin.value ? [{ title: '申請者', key: 'applicant' }] : []),
  { title: '開催日時', key: 'startAt' },
  { title: '状態', key: 'status' },
  { title: '申請日時', key: 'createdAt' }
])
</script>

<template>
  <v-container>
    <v-btn
      to="/manage/contests"
      variant="tonal"
      color="action-purple"
      prepend-icon="mdi-arrow-left"
      class="mb-3"
    >
      コンテスト管理に戻る
    </v-btn>
    <v-data-table
      :headers="headers"
      :items="applications ?? []"
      locale="ja"
      no-data-text="申請はありません"
      :sort-by="[{ key: 'createdAt', order: 'desc' }]"
    >
      <template #top>
        <v-toolbar
          flat
          color="transparent"
        >
          <v-toolbar-title>コンテスト開催の申請</v-toolbar-title>
          <v-spacer />
          <v-btn
            color="primary"
            to="/manage/contests/applications/new"
            variant="tonal"
            prepend-icon="mdi-plus"
          >
            開催を申請する
          </v-btn>
        </v-toolbar>
      </template>
      <template #item.name="{ item }">
        <NuxtLink :to="`/manage/contests/applications/${item.id}`">
          {{ item.name }}
        </NuxtLink>
      </template>
      <template #item.startAt="{ item }">
        {{ formatDate(item.startAt) }}
      </template>
      <template #item.createdAt="{ item }">
        {{ formatDate(item.createdAt) }}
      </template>
      <template #item.status="{ item }">
        <v-chip
          :color="APPLICATION_STATUSES[item.status].color"
          :prepend-icon="APPLICATION_STATUSES[item.status].icon"
          size="small"
        >
          {{ APPLICATION_STATUSES[item.status].title }}
        </v-chip>
      </template>
    </v-data-table>
  </v-container>
</template>
