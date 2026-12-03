<script setup lang="ts">
import { contestApplicationsApi } from '~/utils/apis'

definePageMeta({
  middleware: 'authenticated',
  layout: 'top'
})

useHead({ title: 'コンテストの開催の申請' })

const toast = useToast()
const dayjs = useDayjs()
const router = useRouter()
const repo = contestApplicationsApi()

const INPUT_FORMAT = 'YYYY-MM-DDTHH:mm'

const form = ref()
const loading = ref(false)
const params = reactive({
  name: '',
  slug: '',
  description: '',
  startAt: dayjs().add(7, 'day').startOf('hour').format(INPUT_FORMAT),
  endAt: dayjs().add(7, 'day').startOf('hour').add(2, 'hour').format(INPUT_FORMAT),
  message: '',
  adminNames: [] as string[]
})

const rules = {
  required: [(v: string) => !!v?.trim() || 'このフィールドは必須です。'],
  slug: [
    (v: string) => /^[a-z0-9][a-z0-9_-]{2,39}$/.test(v) ||
      '小文字の英数字・ハイフン・アンダースコアで 3〜40 文字にしてください。',
    (v: string) => !['new', 'applications'].includes(v) || 'この URL は使えません。'
  ],
  endAt: [
    (v: string) => dayjs(v).isAfter(dayjs(params.startAt)) || '終了は開始より後にしてください。'
  ]
}

// 共同管理者は申請と一緒に送るので、ここでは一覧に足すだけ (重複は除く)
const addAdmins = (names: string[]) => {
  params.adminNames = [...new Set([...params.adminNames, ...names])]
}
const removeAdmin = (name: string) => {
  params.adminNames = params.adminNames.filter((n) => n !== name)
}

async function submit() {
  const { valid } = await form.value.validate()
  if (!valid) return
  loading.value = true
  try {
    const created = await repo.create({
      name: params.name,
      slug: params.slug,
      description: params.description,
      startAt: dayjs(params.startAt).format(),
      endAt: dayjs(params.endAt).format(),
      message: params.message,
      adminNames: params.adminNames
    })
    toast.success('申請しました。審査の結果はメールでお知らせします。')
    await router.push(`/manage/contests/applications/${created.id}`)
  } catch (e) {
    toast.error(getErrorMessage(e, '申請できませんでした。'))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <v-container>
    <v-card :loading="loading">
      <v-card-title>コンテストの開催を申請する</v-card-title>
      <v-card-text>
        <p class="mb-4">
          申請が承認されると、コンテストが作られ、あなたがそのコンテストの管理者になります。
          問題を作れるように、writer 権限も付与されます。
          開催日時は申請の時点では仮でも構いません。承認後に管理画面で変更できます。
        </p>
        <v-form
          ref="form"
          @submit.prevent="submit"
        >
          <v-text-field
            v-model="params.name"
            label="コンテスト名"
            counter="100"
            maxlength="100"
            :rules="rules.required"
          />
          <v-text-field
            v-model="params.slug"
            label="URL に使う名前 (slug)"
            hint="https://mofecoder.com/contests/〇〇 の部分、変更不可"
            persistent-hint
            :rules="rules.slug"
          />
          <v-textarea
            v-model="params.description"
            class="mt-4"
            label="コンテストの説明"
            counter="4096"
            maxlength="4096"
            rows="3"
            auto-grow
          />
          <v-row>
            <v-col
              cols="12"
              md="6"
            >
              <v-text-field
                v-model="params.startAt"
                type="datetime-local"
                label="開始日時"
                :rules="rules.required"
              />
            </v-col>
            <v-col
              cols="12"
              md="6"
            >
              <v-text-field
                v-model="params.endAt"
                type="datetime-local"
                label="終了日時"
                :rules="[...rules.required, ...rules.endAt]"
              />
            </v-col>
          </v-row>
          <ManageUserList
            :users="params.adminNames"
            placeholder="管理者を追加"
            bulk
            @add="addAdmins"
            @remove="removeAdmin"
          >
            <template #subheader>
              そのほかのコンテスト管理者
            </template>
            <template #emptyMessage>
              追加の管理者はいません。
            </template>
          </ManageUserList>
          <v-textarea
            v-model="params.message"
            class="mt-4"
            label="運営へのメッセージ"
            counter="2000"
            maxlength="2000"
            rows="3"
            auto-grow
          />
          <v-btn
            class="mt-4"
            color="primary"
            type="submit"
            :disabled="loading"
          >
            申請する
          </v-btn>
        </v-form>
      </v-card-text>
    </v-card>
  </v-container>
</template>
