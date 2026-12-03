<script setup lang="ts">
defineProps<{
  selectLabel: string
  languages: Language[]
}>()
const model = defineModel<Language>()

function filter(value: string, queryText: string) {
  function toHalf(str: string): string {
    const offset = 'Ａ'.charCodeAt(0) - 'A'.charCodeAt(0)
    return str.replace(/[Ａ-Ｚａ-ｚ０-９]/g, (s) =>
      String.fromCharCode(s.charCodeAt(0) - offset)
    )
  }

  return value.toLowerCase().includes(toHalf(queryText).toLowerCase())
}
</script>

<template>
  <div class="container">
    <v-autocomplete
      v-model="model"
      class="selector"
      :items="languages"
      :label="selectLabel"
      :custom-filter="filter"
      hide-details
      return-object
      item-title="name"
      variant="outlined"
      density="comfortable"
    />
    <v-tooltip
      v-if="model"
      location="top"
      :text="`&quot;${model.name}&quot; のコンパイル・実行コマンド等の情報`"
    >
      <template #activator="{ props: p }">
        <v-btn
          icon="mdi-information-outline"
          aria-label="言語の詳細"
          v-bind="p"
          variant="text"
          target="_blank"
          :to="`/languages?lang=${model.key}`"
        />
      </template>
    </v-tooltip>
  </div>
</template>

<style lang="scss" scoped>
.container {
  display: flex;

  .selector {
    max-width: 23em;
  }
}
</style>
