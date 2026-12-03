<script setup lang="ts">
import { manageContestsApi } from '~/utils/apis'
import { useUserStore } from '~/store/user'

definePageMeta({
  middleware: 'authenticated',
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
const isAdmin = computed(() => useUserStore().isAdmin)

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
      canEdit: contest.canEdit,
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
    no-data-text="担当しているコンテストはありません"
  >
    <template #top>
      <v-toolbar
        flat
        color="transparent"
      >
        <v-toolbar-title>コンテスト一覧</v-toolbar-title>
        <v-spacer />
        <v-btn
          class="mb-2 mr-2"
          to="/manage/contests/applications"
          variant="tonal"
          prepend-icon="mdi-clipboard-text-outline"
        >
          開催の申請
        </v-btn>
        <v-btn
          v-if="isAdmin"
          color="primary"
          class="mb-2"
          to="/manage/contests/new"
          variant="tonal"
          prepend-icon="mdi-plus"
        >
          コンテストを作成
        </v-btn>
        <v-btn
          v-else
          color="primary"
          class="mb-2"
          to="/manage/contests/applications/new"
          variant="tonal"
          prepend-icon="mdi-plus"
        >
          開催を申請する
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
        v-if="item.canEdit"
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
