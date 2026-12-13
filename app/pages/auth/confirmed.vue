<script setup lang="ts">
import { useUserStore } from '~/store/user'

definePageMeta({
  layout: 'top'
})

useHead({ title: 'メールアドレスの確認' })

const route = useRoute()
const success = computed(() => route.query.account_confirmation_success === 'true')

onMounted(async () => {
  if (success.value) await useUserStore().fetchUser(true)
})
</script>

<template>
  <v-container class="pa-0">
    <v-empty-state
      v-if="success"
      icon="mdi-email-check-outline"
      title="メールアドレスを変更しました"
      text="次回から、新しいメールアドレスでログインできます。"
    >
      <template #actions>
        <v-btn
          color="primary"
          to="/user"
        >
          ユーザ情報へ
        </v-btn>
      </template>
    </v-empty-state>
    <v-empty-state
      v-else
      icon="mdi-email-alert-outline"
      title="確認できませんでした"
      text="リンクの有効期限が切れているか、すでに確認済みです。もう一度メールアドレスの変更からやり直してください。"
    >
      <template #actions>
        <v-btn
          color="primary"
          to="/user"
        >
          ユーザ情報へ
        </v-btn>
      </template>
    </v-empty-state>
  </v-container>
</template>
