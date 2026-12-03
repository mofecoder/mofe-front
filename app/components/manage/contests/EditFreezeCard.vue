<script setup lang="ts">
import type { ContestEditParam } from '~/types/contest'

const props = defineProps<{
  freezeMinutes: number | null
  unfreezeAt: string | null
  frozen: boolean
  loading?: boolean
}>()

const emit = defineEmits<{
  submit: [value: Pick<ContestEditParam, 'freezeMinutes' | 'unfreezeAt'>]
}>()

const dayjs = useDayjs()
const { confirm } = useConfirm()

const INPUT_FORMAT = 'YYYY-MM-DDTHH:mm'

const minutes = ref(String(props.freezeMinutes ?? 0))
const releaseMode = ref<'manual' | 'auto'>(props.unfreezeAt ? 'auto' : 'manual')
const releaseAt = ref(props.unfreezeAt ? dayjs(props.unfreezeAt).format(INPUT_FORMAT) : '')

const minutesRules = [
  (v: string) => /^\d+$/.test(v) || '0 以上の整数を入力してください'
]
const valid = computed(
  () => minutesRules.every((rule) => rule(minutes.value) === true) &&
    (releaseMode.value === 'manual' || releaseAt.value !== '')
)

function save() {
  const value = Number(minutes.value)
  emit('submit', {
    freezeMinutes: value > 0 ? value : null,
    unfreezeAt: value > 0 && releaseMode.value === 'auto'
      ? dayjs(releaseAt.value).format()
      : null
  })
}

// 解除の時刻だけを送る (書きかけの凍結の分数は保存しない)
async function release() {
  const ok = await confirm({
    title: '順位表の凍結を今すぐ解除しますか？',
    text: '参加者に凍結後の結果が公開され、終了後なら提出の一覧も公開されます。',
    color: 'warning',
    confirmText: '解除する'
  })
  if (!ok) return
  emit('submit', { unfreezeAt: dayjs().format() })
}
</script>

<template>
  <v-card :loading="loading">
    <v-card-title>順位表の凍結</v-card-title>
    <v-card-text>
      <v-alert
        v-if="frozen"
        type="warning"
        variant="tonal"
        class="mb-4"
        icon="mdi-snowflake"
        text="順位表は凍結中です。参加者には凍結の開始までの結果だけが表示されます。"
      />
      <v-text-field
        v-model="minutes"
        label="終了の何分前から凍結するか"
        hint="0 なら凍結しません。出題者・テスター・管理者は凍結後も凍結されていない順位表を見られます。"
        persistent-hint
        suffix="分前"
        :rules="minutesRules"
      />
      <v-radio-group
        v-model="releaseMode"
        class="mt-4"
        label="凍結の解除"
        :disabled="Number(minutes) === 0"
      >
        <v-radio
          label="手動で解除する"
          value="manual"
        />
        <v-radio
          label="日時を決めて自動で解除する"
          value="auto"
        />
      </v-radio-group>
      <v-text-field
        v-if="releaseMode === 'auto'"
        v-model="releaseAt"
        type="datetime-local"
        label="解除する日時"
        :disabled="Number(minutes) === 0"
      />
      <p class="text-body-small text-medium-emphasis">
        凍結中は、提出の一覧も解除されるまで管理者以外に公開されません。解説は凍結に関係なく終了後に公開されます。
      </p>
    </v-card-text>
    <v-card-actions>
      <v-btn
        color="primary"
        variant="flat"
        prepend-icon="mdi-content-save"
        :disabled="!valid || loading"
        @click="save"
      >
        保存する
      </v-btn>
      <v-btn
        v-if="frozen"
        color="warning"
        variant="tonal"
        prepend-icon="mdi-snowflake-melt"
        :disabled="loading"
        @click="release"
      >
        今すぐ解除する
      </v-btn>
    </v-card-actions>
  </v-card>
</template>
