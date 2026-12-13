<script setup lang="ts">
definePageMeta({ layout: 'top' })

useHead({
  title: 'プライバシーポリシー'
})
</script>

<template>
  <v-card flat>
    <v-card-text>
      <h3 class="mb-2">
        Google Analytics について
      </h3>
      <p class="mb-4">
        MOFE では、アクセス解析ツール Google Analytics を利用しています。 Google
        Analytics では、データ収集のため Cookie を使用しています。
        このデータは匿名で収集されていて、個人を特定する情報は含まれていません。
      </p>
      <h3 class="mb-2">
        IP アドレスの収集について
      </h3>
      <p class="mb-4">
        MOFE では、アクセス時やログイン時に IP アドレスを収集しています。
        スパム等の悪意を持ったアクセスへの対応以外の目的でこの IP
        アドレスの情報を使うことはありません。
      </p>
    </v-card-text>
  </v-card>
</template>
