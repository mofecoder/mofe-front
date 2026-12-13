<script setup lang="ts">
definePageMeta({ layout: 'top' })

useHead({
  title: '提出できる言語についての情報'
})

const { activeLanguages: languages, findLanguage } = useLanguages()

// ?lang= は key か、過去の lang（alias）
const getIndex = () => {
  const lang = route.query.lang
  if (typeof lang !== 'string') return null
  const key = findLanguage(lang)?.language.key
  const index = languages.value.findIndex((l) => l.key === key)
  return index === -1 ? null : index
}
const route = useRoute()

// 開くパネル。一覧は非同期に取るので、watch ではなく描画のときに ?lang= から計算する
// （SSR で一覧が届く前に決めると、クライアントと食い違う）。開閉したらその値を使う
const opened = ref<number | null | undefined>(undefined)
watch(
  () => route.query.lang,
  () => {
    opened.value = undefined
  }
)
const selected = computed({
  get: () => (opened.value === undefined ? getIndex() : opened.value),
  set: (v) => {
    opened.value = v ?? null
  }
})
</script>

<template>
  <div>
    <p class="mb-4">
      MOFE で利用できる言語のコンパイルコマンド・導入ライブラリなど
    </p>
    <v-expansion-panels v-model="selected">
      <v-expansion-panel
        v-for="lang in languages"
        :key="lang.key"
        :title="lang.name"
      >
        <template #text>
          <p
            v-if="lang.legacy"
            class="mb-2"
          >
            旧ジャッジでジャッジします。
          </p>
          <p
            v-if="lang.compileCommand"
            class="mb-2"
          >
            コンパイルコマンド：<code v-text="lang.compileCommand" />
          </p>
          <p
            v-if="lang.runCommand"
            class="mb-2"
          >
            実行コマンド：<code v-text="lang.runCommand" />
          </p>
          <p
            v-if="lang.libraries"
            class="mb-2"
          >
            ライブラリ：<span v-html="lang.libraries" />
          </p>
        </template>
      </v-expansion-panel>
    </v-expansion-panels>
  </div>
</template>

<style scoped lang="scss"></style>
