<script setup lang="ts">
const props = defineProps<{
  markdown?: string | null
}>()

const div = ref<HTMLDivElement>()
const { $render } = useNuxtApp()
function renderKatex() {
  if (!div.value) return
  $render(div.value)
}
onMounted(renderKatex)
watch(() => props.markdown, renderKatex, { flush: 'post' })
</script>

<template>
  <div
    ref="div"
    v-html="$md.render(markdown ?? '')"
  />
</template>

<style scoped lang="scss">
:deep(mark) {
  color: rgb(var(--v-theme-on-surface));
  background: color-mix(in srgb, rgb(var(--v-theme-warning)) 30%, rgb(var(--v-theme-surface)));
}

:deep(.katex-error) {
  color: red;
}
</style>
