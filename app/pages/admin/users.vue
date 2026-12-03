<script setup lang="ts">
import { adminApi } from '~/utils/apis'
import type { User } from '~/types/adminUser'
import { formatDate } from '~/utils/formatting'
import type { DataTableHeader } from '~/types/datatable'

definePageMeta({
  middleware: 'admin',
  layout: 'top'
})

useHead({
  title: 'ユーザの管理'
})

const toast = useToast()
const { confirm } = useConfirm()
const adminRepo = adminApi()
const { data: users, refresh } = await useAsyncData('admin:users', () =>
  adminRepo.users()
)
const headers = [
  { title: 'ユーザ名', key: 'name' },
  { title: '権限', key: 'role' },
  { title: '登録日時', key: 'createdAt', align: 'end' },
  { title: '最終ログイン', key: 'signInDate', align: 'end' },
  { title: 'AtCoder ID', key: 'atcoder' },
  { title: 'writer リクエストコード', key: 'writerRequestCode' }
] satisfies DataTableHeader[]

const items = computed(() =>
  users.value?.map((user) => ({
    ...user,
    createdAt: formatDate(user.createdAt),
    writerRequestCode: user.writerRequestCode || '未発行',
    signInDate: user.currentSignInAt && formatDate(user.currentSignInAt)
  }))
)

const update = async (userId: number, name: string, role: User['role']) => {
  const ok = await confirm({
    title: '権限を変更しますか？',
    text: `${name} を ${role} にします。`,
    confirmText: '変更'
  })
  if (!ok) return
  try {
    await adminRepo.updateUserRole(userId, { role })
    await refresh()
  } catch (e) {
    toast.error(getErrorMessage(e, '権限を変更できませんでした。'))
  }
}

const search = ref('')
</script>

<template>
  <div>
    <h2>ユーザの管理</h2>
    <v-text-field
      v-model="search"
      prepend-icon="mdi-magnify"
      label="検索"
      hide-details
    />
    <v-data-table
      :headers="headers"
      :items="items"
      :search="search"
      density="comfortable"
      items-per-page="20"
    >
      <template #item.role="{ item }">
        <template v-if="item.role === 'member'">
          member
          <v-icon-btn
            size="small"
            icon="mdi-arrow-up-circle"
            aria-label="writer にする"
            variant="text"
            @click="update(item.id, item.name, 'writer')"
          />
        </template>
        <template v-else-if="item.role === 'writer'">
          writer
          <v-icon-btn
            size="small"
            icon="mdi-arrow-down-circle"
            aria-label="member に戻す"
            variant="text"
            @click="update(item.id, item.name, 'member')"
          />
        </template>
        <template v-else>
          {{ item.role }}
        </template>
      </template>
      <template #item.atcoder="{ item }">
        <RatingColored
          class="atcoder"
          :atcoder-id="item.atcoderId"
          :rating="item.atcoderRating"
          :text="item.atcoderId || ''"
        />
      </template>
    </v-data-table>
  </div>
</template>

<style scoped lang="scss">
.atcoder {
  font-weight: bold;
  text-decoration: none;
}
</style>
