<script lang="ts" setup>
const title = 'MOFE'
useHead({
  title,
  titleTemplate: `%s | ${title}`,
  meta: [
    { charset: 'utf-8' },
    { name: 'viewport', content: 'width=device-width, initial-scale=1' },
    {
      name: 'description',
      content: 'プログラミングコンテストサイト MOFE'
    }
  ],
  link: [{ rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }]
})

// テーマ: マウントの後に、保存した選択 (cookie) と OS の設定に合わせる。
// 「システム」のときは OS の設定が変わったことにも追従する
const themeMode = useThemeMode()
const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
onMounted(themeMode.apply)
watch([themeMode.mode, systemDark], themeMode.apply)
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <ToastHost />
  <ConfirmDialog />
</template>

<style lang="scss">
@use '@/styles/style';
</style>
