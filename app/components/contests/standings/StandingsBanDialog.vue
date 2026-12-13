<script setup lang="ts">
import type { Standing } from '~/types/standings'
import { standingsBansApi } from '~/utils/apis'

const props = defineProps<{ slug: string, user: Standing['user'] }>()
const emit = defineEmits<{ close: [], reload: [] }>()
const repo = standingsBansApi()
const toast = useToast()
const selected = ref<string[]>(props.user.teamMember ? [] : [props.user.name])
const saving = ref(false)

async function submit() {
  if (saving.value || !selected.value.length) return
  saving.value = true
  const slug = props.slug
  const failed: string[] = []
  for (const userName of selected.value) {
    try {
      await repo.create({ slug, userName })
    } catch (e) {
      failed.push(`${userName}：${getErrorMessage(e, 'BAN に失敗しました。')}`)
    }
  }
  if (failed.length) toast.error(failed.join('\n'))
  else toast.success('順位表から BAN しました。')
  emit('close')
  emit('reload')
}
</script>

<template>
  <v-dialog
    :model-value="true"
    max-width="480"
    :persistent="saving"
    scrollable
    @update:model-value="!$event && emit('close')"
  >
    <v-card title="順位表から BAN">
      <v-card-text>
        <template v-if="user.teamMember">
          {{ user.name }} から BAN するメンバーを選んでください。
          <v-checkbox
            v-for="member in user.teamMember"
            :key="member"
            v-model="selected"
            :value="member"
            :label="member"
            :disabled="saving"
            density="compact"
            hide-details
          />
        </template>
        <p v-else>
          {{ user.name }} を順位表から BAN しますか？
        </p>
        <p class="mt-3 text-body-medium">
          対象者の提出は順位と問題ごとの統計から除外されます。提出一覧と参加登録はそのまま残ります。管理ページで解除できます。
        </p>
      </v-card-text>
      <v-card-actions>
        <v-btn
          :disabled="saving"
          @click="emit('close')"
        >
          キャンセル
        </v-btn>
        <v-btn
          color="error"
          :loading="saving"
          :disabled="!selected.length"
          @click="submit"
        >
          BAN する
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
