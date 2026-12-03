<script setup lang="ts">
import { submissionsApi } from '~/utils/apis'

definePageMeta({
  layout: 'contest'
})

const route = useRoute()
const router = useRouter()
const { contest } = useContest()
const toast = useToast()
const { findLanguage } = useLanguages()

useHead(() => ({
  title: `提出の比較 - ${contest.value?.name}`,
  titleTemplate: null
}))

const parseId = (value: unknown) => {
  const text = Array.isArray(value) ? value[0] : value
  return typeof text === 'string' && /^[1-9]\d*$/.test(text) ? Number(text) : null
}

const inputs = reactive({
  a: String(parseId(route.query.a) ?? ''),
  b: String(parseId(route.query.b) ?? '')
})
const ids = computed(() => ({
  a: parseId(route.query.a),
  b: parseId(route.query.b)
}))
// 「戻る」などで URL が変わったら、入力欄も URL に合わせる
watch(ids, ({ a, b }) => {
  inputs.a = String(a ?? '')
  inputs.b = String(b ?? '')
})

const submissionsRepo = submissionsApi()
const { data, status } = await useAsyncData(
  () => `compare:${ids.value.a}:${ids.value.b}`,
  async () => {
    const { a, b } = ids.value
    if (a == null || b == null) return null
    try {
      const [before, after] = await Promise.all([
        submissionsRepo.source(a),
        submissionsRepo.source(b)
      ])
      return { before, after }
    } catch (e) {
      toast.error(getErrorMessage(e, 'ソースを取得できませんでした。'))
      return null
    }
  },
  { watch: [ids] }
)

const language = computed(() =>
  data.value && data.value.before.lang === data.value.after.lang
    ? findLanguage(data.value.before.lang)
    : undefined
)

const canCompare = computed(
  () => parseId(inputs.a) != null && parseId(inputs.b) != null
)
const compare = () =>
  router.push({ query: { a: inputs.a, b: inputs.b } })
const swap = () => {
  ;[inputs.a, inputs.b] = [inputs.b, inputs.a]
  compare()
}

const describe = (s: { id: number, user: string, lang: string, status: string }) =>
  `#${s.id} ${s.user} (${findLanguage(s.lang)?.name ?? s.lang}, ${s.status})`
</script>

<template>
  <v-card :loading="status === 'pending'">
    <v-card-title>提出の比較</v-card-title>
    <v-card-text>
      <v-form
        class="d-flex flex-wrap align-center ga-3"
        @submit.prevent="compare"
      >
        <v-text-field
          v-model="inputs.a"
          label="比較元の提出 ID"
          density="compact"
          hide-details
          style="max-width: 200px"
        />
        <v-btn
          icon="mdi-swap-horizontal"
          variant="text"
          aria-label="左右を入れ替える"
          @click="swap"
        />
        <v-text-field
          v-model="inputs.b"
          label="比較先の提出 ID"
          density="compact"
          hide-details
          style="max-width: 200px"
        />
        <v-btn
          color="primary"
          type="submit"
          :disabled="!canCompare"
        >
          比較する
        </v-btn>
      </v-form>
      <p class="text-body-small text-medium-emphasis mt-2">
        見られる提出だけを比較できます。
      </p>
      <template v-if="data">
        <v-row class="mt-4 text-body-medium">
          <v-col cols="6">
            {{ describe(data.before) }}
          </v-col>
          <v-col cols="6">
            {{ describe(data.after) }}
          </v-col>
        </v-row>
        <ContestsSubmissionsSourceDiff
          :before="data.before.source"
          :after="data.after.source"
          :language="language"
        />
      </template>
    </v-card-text>
  </v-card>
</template>
