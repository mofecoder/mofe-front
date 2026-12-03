<script setup lang="ts">
import { MAX_EDITORIAL_CHARS } from '~/constants/limits'
import { manageProblemsApi } from '~/utils/apis'

const props = defineProps<{
  problemId: number
}>()

defineEmits<{
  update: []
}>()

const toast = useToast()
const manageProblemsRepo = manageProblemsApi()
const { data, error } = await useAsyncData(
  () => `manage:problem:${props.problemId}`,
  () => manageProblemsRepo.get(props.problemId)
)

const editorial = ref(data.value?.editorial ?? '')
const savedEditorial = ref(editorial.value)
const changed = computed(() => editorial.value !== savedEditorial.value)
const saving = ref(false)
const previewMarkdown = refDebounced(editorial, 300)

watch(data, (problem) => {
  if (!problem || changed.value || saving.value) return
  savedEditorial.value = problem.editorial ?? ''
  editorial.value = savedEditorial.value
})

onBeforeRouteLeave(() => {
  if (changed.value && import.meta.client) {
    return window.confirm('変更が保存されていませんが、移動してもよろしいですか？')
  }
})

const formCheck = (event: BeforeUnloadEvent) => {
  if (changed.value) {
    event.preventDefault()
  }
}

onMounted(() => {
  window.addEventListener('beforeunload', formCheck)
})

onUnmounted(() => {
  window.removeEventListener('beforeunload', formCheck)
})

const save = async () => {
  if (!data.value || !changed.value || saving.value) return

  const submittedEditorial = editorial.value
  saving.value = true
  try {
    await manageProblemsRepo.updateEditorial(props.problemId, submittedEditorial)
    savedEditorial.value = submittedEditorial
    toast.success('解説を更新しました。')
  } catch (e) {
    toast.error(getErrorMessage(e, '解説を保存できませんでした。'))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <v-card-text>
    <v-alert
      v-if="error"
      type="error"
    >
      {{ getErrorMessage(error, '解説を読み込めませんでした。') }}
    </v-alert>
    <template v-else-if="data">
      <v-row>
        <v-col
          cols="12"
          md="6"
        >
          <MarkdownTextarea
            v-model="editorial"
            label="解説 (Markdown)"
            hint="コンテストの終了後に参加者へ公開されます。順位表の凍結とは関係ありません。"
            persistent-hint
            variant="outlined"
            auto-grow
            :counter="MAX_EDITORIAL_CHARS"
            :maxlength="MAX_EDITORIAL_CHARS"
            @keydown.ctrl.enter.prevent="save"
          />
        </v-col>
        <v-col
          cols="12"
          md="6"
        >
          <div class="preview-panel">
            <div class="text-caption text-medium-emphasis mb-1">
              プレビュー
            </div>
            <v-sheet
              border
              rounded
              class="preview pa-4"
            >
              <MarkdownContent
                v-if="previewMarkdown.trim()"
                :markdown="previewMarkdown"
              />
              <p
                v-else
                class="text-body-small text-medium-emphasis"
              >
                プレビューはここに表示されます
              </p>
            </v-sheet>
          </div>
        </v-col>
      </v-row>
      <v-btn
        class="mt-4"
        color="primary"
        prepend-icon="mdi-content-save"
        block
        :disabled="!changed"
        :loading="saving"
        @click="save"
      >
        保存
      </v-btn>
    </template>
  </v-card-text>
</template>

<style scoped lang="scss">
@use '@/styles/markdown';

.preview {
  @include markdown.markdown();
  overflow: auto;
}

@media (min-width: 960px) {
  .preview-panel {
    position: sticky;
    top: calc(var(--v-layout-top) + 16px);
  }

  .preview {
    max-height: calc(100vh - var(--v-layout-top) - 64px);
  }
}
</style>
