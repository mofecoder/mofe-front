<script setup lang="ts">
import { useUserStore } from '~/store/user'
import { authApi } from '~/utils/apis'

const toast = useToast()
const authRepo = authApi()
const { user } = storeToRefs(useUserStore())

const form = ref()
const loading = ref(false)
const sentTo = ref('')
const params = reactive({
  email: '',
  currentPassword: ''
})

const rules = {
  required: [(v: string) => !!v || 'このフィールドは必須です。'],
  email: [
    (v: string) => !!v || 'このフィールドは必須です。',
    (v: string) => /.+@.+\..+/.test(v) || 'メールアドレスの形式が無効です。',
    (v: string) =>
      v !== user.value?.email || '今のメールアドレスと同じです。'
  ]
}

async function submit() {
  const { valid } = await form.value.validate()
  if (!valid) return
  loading.value = true
  try {
    await authRepo.updateAccount({ ...params })
    sentTo.value = params.email
    form.value.reset()
  } catch (e) {
    toast.error(getAuthErrors(e).join(' '))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <v-card :loading="loading">
    <v-card-title>メールアドレスの変更</v-card-title>
    <v-card-text>
      <p class="mb-4">
        今のメールアドレス: {{ user?.email }}
      </p>
      <v-alert
        v-if="sentTo"
        type="info"
        variant="tonal"
        class="mb-4"
        title="確認メールを送りました"
        :text="`${sentTo} に届いたメールのリンクを開くと、変更が完了します。それまでは今のメールアドレスのままです。`"
      />
      <v-form
        ref="form"
        @submit.prevent="submit"
      >
        <v-text-field
          v-model="params.email"
          type="email"
          label="新しいメールアドレス"
          autocomplete="email"
          :rules="rules.email"
        />
        <v-text-field
          v-model="params.currentPassword"
          type="password"
          label="現在のパスワード"
          autocomplete="current-password"
          :rules="rules.required"
        />
        <v-btn
          color="primary"
          type="submit"
          :disabled="loading"
        >
          確認メールを送る
        </v-btn>
      </v-form>
    </v-card-text>
  </v-card>
</template>
