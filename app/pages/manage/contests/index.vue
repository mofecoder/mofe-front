<script setup lang="ts">
import { manageContestsApi } from '~/utils/apis'

definePageMeta({
  middleware: 'admin',
  layout: 'top'
})

useHead({
  title: 'コンテストの管理'
})

const manageContestsRepo = manageContestsApi()
const { data: contests } = await useAsyncData('manage:contests', () =>
  manageContestsRepo.list()
)
const dayjs = useDayjs()

const headers = [
  { title: 'コンテスト名', key: 'name' },
  { title: '開始日時', key: 'startAt' },
  { title: '終了日時', key: 'endAt' },
  { title: '', key: 'edit', sortable: false }
]
const items = computed(
  () =>
    contests.value?.map((contest) => ({
      name: contest.name,
      slug: contest.slug,
      startAt: dayjs(contest.startAt).format('YYYY/MM/DD HH:mm'),
      endAt: dayjs(contest.endAt).format('YYYY/MM/DD HH:mm')
    })) || []
)
</script>

<template>
  <v-data-table
    :headers="headers"
    :items="items"
    locale="ja"
  >
    <template #top>
      <v-toolbar
        flat
        color="transparent"
      >
        <v-toolbar-title>コンテスト一覧</v-toolbar-title>
        <v-spacer />
        <v-btn
          color="primary"
          class="mb-2"
          to="/manage/contests/new"
          variant="tonal"
          prepend-icon="mdi-plus"
        >
          コンテストを作成
        </v-btn>
      </v-toolbar>
    </template>
    <template #item.edit="{ item }">
      <v-btn
        size="small"
        density="comfortable"
        :to="`/contests/${item.slug}`"
        icon="mdi-eye"
        aria-label="コンテストを見る"
        variant="text"
      />
      <v-btn
        size="small"
        density="comfortable"
        :to="`/manage/contests/${item.slug}`"
        icon="mdi-pencil"
        aria-label="コンテストを編集"
        variant="text"
      />
    </template>
  </v-data-table>
</template>

<style scoped lang="scss"></style>
