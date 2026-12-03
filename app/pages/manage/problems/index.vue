<script setup lang="ts">
import { useUserStore } from '~/store/user'
import { manageProblemsApi } from '~/utils/apis'

definePageMeta({
  middleware: 'authenticated',
  layout: 'top'
})
useHead({
  title: '問題の管理'
})

const headers = [
  { title: 'ID', key: 'id' },
  { title: '問題名', key: 'name' },
  { title: '難易度', key: 'difficulty' },
  { title: 'コンテスト名', key: 'contestName' },
  { title: 'writer', key: 'writerUser' },
  { title: '', key: 'edit', sortable: false }
]

const userStore = useUserStore()
const route = useRoute()
const router = useRouter()
const isWriter = computed(() => userStore.user?.role === 'writer')
const showTested = computed({
  get: () => route.query.tested !== 'false',
  set: (value: boolean) => {
    void router.replace({
      query: { ...route.query, tested: value ? undefined : 'false' }
    })
  }
})
const includeTested = computed(() => !userStore.isAdmin && (!isWriter.value || showTested.value))

const manageProblemsRepo = manageProblemsApi()
const { data: problems } = await useAsyncData(
  'manage:problems',
  () => manageProblemsRepo.list({ includeTested: includeTested.value }),
  { watch: [includeTested] }
)

const items = computed(() =>
  problems.value
    ? problems.value.map((p) => ({
        id: p.id,
        name: p.name,
        contestName: p.contest?.name,
        writerUser: p.writerUser,
        difficulty: p.difficulty,
        contestSlug: p.contest?.slug,
        tester: p.tester
      }))
    : []
)
</script>

<template>
  <v-data-table
    density="comfortable"
    :headers="headers"
    :items="items"
    items-per-page="20"
    locale="ja"
    no-data-text="表示できる問題がありません"
  >
    <template #top>
      <v-toolbar
        flat
        color="transparent"
      >
        <v-toolbar-title>問題一覧</v-toolbar-title>
        <v-spacer />
        <v-btn
          v-if="isWriter || userStore.isAdmin"
          color="primary"
          class="mb-2"
          to="/manage/problems/new"
          variant="tonal"
          prepend-icon="mdi-plus-box"
        >
          問題を作成
        </v-btn>
        <template
          v-if="isWriter"
          #extension
        >
          <v-switch
            v-model="showTested"
            class="mx-4"
            label="テスターをしている問題も表示"
            color="primary"
            hide-details
          />
        </template>
      </v-toolbar>
    </template>
    <template #item.name="{ item }">
      {{ item.name }}
      <v-chip
        v-if="item.tester"
        class="ml-2"
        size="small"
      >
        テスター
      </v-chip>
    </template>
    <template #item.contestName="{ item }">
      <NuxtLink
        v-if="item.contestSlug"
        :to="`/contests/${item.contestSlug}`"
      >
        {{ item.contestName }}
      </NuxtLink>
      <span
        v-else
        class="text-medium-emphasis"
      >未所属</span>
    </template>
    <template #item.edit="{ item }">
      <v-btn
        :icon="item.tester ? 'mdi-eye' : 'mdi-pencil'"
        :aria-label="item.tester ? '問題を見る' : '問題を編集'"
        variant="text"
        size="small"
        density="comfortable"
        :to="`/manage/problems/${item.id}`"
      />
    </template>
  </v-data-table>
</template>

<style scoped lang="scss"></style>
