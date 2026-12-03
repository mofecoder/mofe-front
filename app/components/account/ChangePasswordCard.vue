<script setup lang="ts">
import { authApi } from '~/utils/apis'

const toast = useToast()
const authRepo = authApi()

const form = ref()
const loading = ref(false)
const params = reactive({
  currentPassword: '',
  password: '',
  passwordConfirmation: ''
})

const rules = {
  required: [(v: string) => !!v || 'このフィールドは必須です。'],
  confirmation: [
    (v: string) => v === params.password || 'パスワードが一致しません。'
  ]
}

async function submit() {
  const { valid } = await form.value.validate()
  if (!valid) return
  loading.value = true
  try {
    await authRepo.updateAccount({ ...params })
    toast.success('パスワードを変更しました。')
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
    <v-card-title>パスワードの変更</v-card-title>
    <v-card-text>
      <v-form
        ref="form"
        @submit.prevent="submit"
      >
        <v-text-field
          v-model="params.currentPassword"
          type="password"
          label="現在のパスワード"
          autocomplete="current-password"
          :rules="rules.required"
        />
        <v-text-field
          v-model="params.password"
          type="password"
          label="新しいパスワード"
          autocomplete="new-password"
          :rules="passwordRules"
        />
        <v-text-field
          v-model="params.passwordConfirmation"
          type="password"
          label="新しいパスワード (確認)"
          autocomplete="new-password"
          :rules="rules.confirmation"
        />
        <v-btn
          color="primary"
          type="submit"
          :disabled="loading"
        >
          変更する
        </v-btn>
      </v-form>
    </v-card-text>
  </v-card>
</template>
