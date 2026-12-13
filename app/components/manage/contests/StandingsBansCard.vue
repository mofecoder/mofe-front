<script setup lang="ts">
import type { StandingsBan } from '~/types/standingsBan'
import { standingsBansApi } from '~/utils/apis'

const props = defineProps<{ slug: string }>()
const repo = standingsBansApi()
const { confirm } = useConfirm()
const toast = useToast()
const dayjs = useDayjs()
const removing = ref<number | null>(null)
const { data: bans, status, error, refresh } = await useAsyncData(
  () => `manage:standings-bans:${props.slug}`,
  () => repo.list(props.slug)
)

async function remove(ban: StandingsBan) {
  const slug = props.slug
  if (!await confirm({
    title: `${ban.userName} の BAN を解除しますか？`,
    text: '順位表と問題ごとの統計に再び含めます。',
    confirmText: '解除する'
  })) return
  removing.value = ban.id
  try {
    await repo.destroy({ slug, id: ban.id })
    toast.success('順位表の BAN を解除しました。')
    await refresh()
  } catch (e) {
    toast.error(getErrorMessage(e, 'BAN の解除に失敗しました。'))
  } finally {
    removing.value = null
  }
}
</script>

<template>
  <v-card :loading="status === 'pending'">
    <v-card-title>順位表の BAN</v-card-title>
    <v-card-text>
      <v-alert
        v-if="error"
        type="error"
      >
        {{ getErrorMessage(error, 'BAN 一覧を取得できませんでした。') }}
      </v-alert>
      <v-table v-else-if="bans?.length">
        <thead>
          <tr>
            <th>ユーザー名</th>
            <th>チーム名</th>
            <th>BAN 日時</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="ban in bans"
            :key="ban.id"
          >
            <td>{{ ban.userName }}</td>
            <td>{{ ban.teamName ?? '—' }}</td>
            <td>{{ dayjs(ban.createdAt).format('YYYY/MM/DD HH:mm:ss') }}</td>
            <td>
              <v-btn
                size="small"
                variant="outlined"
                :disabled="removing !== null"
                :loading="removing === ban.id"
                @click="remove(ban)"
              >
                解除
              </v-btn>
            </td>
          </tr>
        </tbody>
      </v-table>
      <p v-else-if="bans">
        BAN されているユーザーはいません。
      </p>
    </v-card-text>
  </v-card>
</template>
