<script setup lang="ts">
import { ref, reactive } from 'vue'
import { manageProblemsApi } from '~/utils/apis'
import { Difficulties } from '~/constants/difficulty'
import { memoryLimitRule } from '~/constants/limits'

const toast = useToast()

const rules = {
  required: [(text: string) => /\S+/.test(text) || 'このフィールドは必須です']
}

const props = defineProps<{
  problemId: number
}>()

const emits = defineEmits<{
  update: []
}>()

const modals = reactive({
  problemStatement: false,
  constraints: false,
  partialScores: false,
  input: false,
  output: false
})

const valid = ref(false)
const updated = ref(false)

const testerError = ref('')
const testerLoading = ref(false)

const changed = ref(false)
const manageProblemsRepo = manageProblemsApi()
const { data: settings } = await useAsyncData('manage:problem-settings', () => manageProblemsRepo.settings())
const { data, refresh } = await useManagedProblem(() => props.problemId)

const problem = ref({ ...data.value!, memoryLimitInput: data.value?.executionMemoryLimit?.toString() })
const memoryLimitEditable = computed(() => settings.value?.executionMemoryLimitEditable === true)
const memoryLimitError = computed(() => {
  if (!memoryLimitEditable.value || problem.value.memoryLimitInput === undefined) return true
  return memoryLimitRule(problem.value.memoryLimitInput)
})
const testers = computed(() => problem.value?.testers ?? [])
watch(
  problem,
  (oldValue, newValue) => {
    if (oldValue === newValue) {
      changed.value = true
    }
  },
  { deep: true }
)

const usePartialScores = computed({
  get() {
    return problem.value!.partialScores !== null
  },
  set(value: boolean) {
    problem.value!.partialScores = value ? '' : null
  }
})

watch(data, () => {
  if (!data.value) return
  problem.value = { ...data.value, memoryLimitInput: data.value.executionMemoryLimit?.toString() }
})

onBeforeRouteLeave(() => {
  if (changed.value && import.meta.client) {
    if (
      !window.confirm('変更が保存されていませんが、移動してもよろしいですか？')
    ) {
      return false
    }
  }
})

const formCheck = (e: BeforeUnloadEvent) => {
  if (changed.value) {
    e.preventDefault()
  }
}

onMounted(() => {
  if (import.meta.client) {
    window.addEventListener('beforeunload', formCheck)
  }
})

onUnmounted(() => {
  if (import.meta.client) {
    window.removeEventListener('beforeunload', formCheck)
  }
})

const onSubmit = async () => {
  if (!problem.value) return
  if (memoryLimitError.value !== true) {
    toast.error(memoryLimitError.value)
    return
  }
  const memoryLimitInput = memoryLimitEditable.value ? problem.value.memoryLimitInput : undefined

  const executionMemoryLimit = memoryLimitInput === undefined ? undefined : Number(memoryLimitInput)
  const memoryLimitChanged = executionMemoryLimit !== undefined && executionMemoryLimit !== problem.value.executionMemoryLimit
  try {
    const saved = await manageProblemsRepo.update(props.problemId, {
      problem: {
        name: problem.value.name,
        difficulty: problem.value.difficulty,
        constraints: problem.value.constraints,
        partialScores: problem.value.partialScores,
        inputFormat: problem.value.inputFormat,
        outputFormat: problem.value.outputFormat,
        statement: problem.value.statement,
        executionTimeLimit: problem.value.executionTimeLimit,
        ...(memoryLimitChanged ? { executionMemoryLimit } : {}),
        submissionLimit1: problem.value.submissionLimit1,
        submissionLimit2: problem.value.submissionLimit2
      }
    })
    if (memoryLimitChanged && problem.value.id === saved.id) {
      problem.value = { ...problem.value, executionMemoryLimit: saved.executionMemoryLimit }
    }
  } catch (e) {
    toast.error(getErrorMessage(e, '問題を保存できませんでした。'))
    return
  }
  updated.value = true
  changed.value = false
  emits('update')
}

const addTester = async (name: string) => {
  testerLoading.value = true
  try {
    await manageProblemsRepo.addTester(props.problemId, { userName: name })
    testerError.value = ''
  } catch (error: unknown) {
    testerError.value = getErrorMessage(error, 'テスターの追加に失敗しました。')
  } finally {
    await refresh()
    testerLoading.value = false
  }
}

const removeTester = async (name: string) => {
  testerLoading.value = true
  try {
    await manageProblemsRepo.removeTester(props.problemId, { userName: name })
  } catch {
    toast.error('テスターの削除に失敗しました。')
  } finally {
    await refresh()
    testerLoading.value = false
  }
}
</script>

<template>
  <v-card
    class="wrapper"
    :loading="!problem"
  >
    <v-card-text>
      <v-alert
        density="compact"
        color="info"
        variant="tonal"
        closable
        class="mb-6"
      >
        テキストエリア内は Ctrl + Enter で保存できます。
      </v-alert>
      <v-form
        v-if="problem"
        v-model="valid"
        @submit.prevent="onSubmit"
      >
        <v-row>
          <v-col
            cols="12"
            md="2"
            class="py-1"
          >
            <v-text-field
              :model-value="problemId"
              readonly
              label="ID"
            />
          </v-col>
          <v-col
            cols="12"
            md="6"
            class="py-1"
          >
            <v-text-field
              v-model="problem.name"
              :rules="rules.required"
              label="問題名"
            />
          </v-col>

          <v-col
            cols="12"
            md="4"
            class="py-1"
          >
            <v-select
              v-model="problem.difficulty"
              :items="Difficulties"
              label="難易度"
            />
          </v-col>
        </v-row>
        <v-row>
          <v-col
            cols="12"
            md="6"
            class="py-1"
          >
            <v-number-input
              v-model="problem.executionTimeLimit"
              :rules="rules.required"
              label="実行時間制限"
              suffix="ms"
              :min="1"
              :max="20000"
              :step="100"
            />
          </v-col>
          <v-col
            v-if="problem.memoryLimitInput !== undefined"
            cols="12"
            md="6"
            class="py-1"
          >
            <ManageProblemsMemoryLimitField
              v-model="problem.memoryLimitInput"
              :disabled="!memoryLimitEditable"
            />
          </v-col>
        </v-row>

        <v-row>
          <v-col
            cols="12"
            md="6"
          >
            <v-number-input
              v-model="problem.submissionLimit1"
              density="comfortable"
              :min="0"
              :max="86400"
              label="提出制限（1つ前）"
              control-variant="stacked"
              suffix="秒"
              :step="5"
              hint="0秒に設定すると制限なし"
            />
          </v-col>
          <v-col
            cols="12"
            md="6"
          >
            <v-number-input
              v-model="problem.submissionLimit2"
              density="comfortable"
              :min="0"
              :max="86400"
              label="提出制限（2つ前）"
              control-variant="stacked"
              suffix="秒"
              :step="5"
              hint="0秒に設定すると制限なし"
            />
          </v-col>
        </v-row>
        <!-- 問題文 -->
        <v-row class="justify-end">
          <MarkdownPreviewButton @click="modals.problemStatement = true" />
        </v-row>
        <v-row class="mt-1">
          <v-col
            cols="12"
            class="pt-0 pb-2"
          >
            <MarkdownTextarea
              v-model="problem.statement"
              :rules="rules.required"
              label="問題文 (Markdown)"
              variant="outlined"
              auto-grow
              counter
              maxlength="4000"
              @keydown.ctrl.enter="onSubmit"
            />
          </v-col>
        </v-row>
        <MarkdownPreviewModal
          title="プレビュー - 問題文"
          :markdown="problem.statement"
          :value="modals.problemStatement"
          @close="modals.problemStatement = false"
        />
        <!-- 制約 -->
        <v-row class="justify-end">
          <MarkdownPreviewButton @click="modals.constraints = true" />
        </v-row>
        <v-row class="mt-1">
          <v-col
            cols="12"
            class="pt-0 pb-2"
          >
            <MarkdownTextarea
              v-model="problem.constraints"
              :rules="rules.required"
              label="制約 (Markdown)"
              variant="outlined"
              auto-grow
              counter
              maxlength="2000"
              @keydown.ctrl.enter="onSubmit"
            />
          </v-col>
        </v-row>
        <MarkdownPreviewModal
          title="プレビュー - 制約"
          :markdown="problem.constraints"
          :value="modals.constraints"
          @close="modals.constraints = false"
        />
        <!-- 部分点 -->
        <v-row class="justify-space-between">
          <v-checkbox
            v-model="usePartialScores"
            density="compact"
            label="部分点を表示する"
            hide-details
          />
          <MarkdownPreviewButton @click="modals.partialScores = true" />
        </v-row>
        <v-row class="mt-1">
          <v-col
            cols="12"
            class="pt-0 pb-2"
          >
            <MarkdownTextarea
              v-model="problem.partialScores"
              :disabled="!usePartialScores"
              label="部分点 (Markdown)"
              variant="outlined"
              auto-grow
              counter
              maxlength="4000"
              @keydown.ctrl.enter="onSubmit"
            />
          </v-col>
        </v-row>
        <MarkdownPreviewModal
          title="プレビュー - 部分点"
          :markdown="problem.partialScores || ''"
          :value="modals.partialScores"
          @close="modals.partialScores = false"
        />
        <!-- 入力 -->
        <v-row class="justify-end">
          <MarkdownPreviewButton @click="modals.input = true" />
        </v-row>
        <v-row class="mt-1">
          <v-col
            cols="12"
            class="pt-0 pb-2"
          >
            <MarkdownTextarea
              v-model="problem.inputFormat"
              :rules="rules.required"
              label="入力 (Markdown)"
              variant="outlined"
              auto-grow
              counter
              maxlength="1000"
              @keydown.ctrl.enter="onSubmit"
            />
          </v-col>
          <v-col cols="12">
            入力形式を示す場合は <code>&lt;div class="code-math"&gt;</code> +
            改行 2 個と
            <code>&lt;/div&gt;</code> で囲むと、中で数式を使うことができます。
          </v-col>
        </v-row>
        <MarkdownPreviewModal
          title="プレビュー - 入力"
          :markdown="problem.inputFormat"
          :value="modals.input"
          @close="modals.input = false"
        />
        <!-- 出力 -->
        <v-row class="justify-end">
          <MarkdownPreviewButton @click="modals.output = true" />
        </v-row>
        <v-row class="mt-1">
          <v-col
            cols="12"
            class="pt-0 pb-2"
          >
            <MarkdownTextarea
              v-model="problem.outputFormat"
              :rules="rules.required"
              label="出力 (Markdown)"
              variant="outlined"
              auto-grow
              counter
              maxlength="1000"
              @keydown.ctrl.enter="onSubmit"
            />
          </v-col>
        </v-row>
        <MarkdownPreviewModal
          title="プレビュー - 出力"
          :markdown="problem.outputFormat"
          :value="modals.output"
          @close="modals.output = false"
        />
        <v-row>
          <v-col cols="12">
            <ProblemsHtmlTagExpansion />
          </v-col>
        </v-row>

        <v-row>
          <v-col cols="12">
            <ManageUserList
              :loading="testerLoading"
              :users="testers"
              :error="testerError"
              placeholder="テスターを追加"
              @add="(users) => addTester(users[0]!)"
              @remove="removeTester"
            >
              <template #emptyMessage>
                テスターは追加されていません
              </template>
              <template #subheader>
                Testers
              </template>
            </ManageUserList>
          </v-col>
        </v-row>
        <!-- 登録ボタン -->
        <v-row>
          <v-col cols="12">
            <v-btn
              :disabled="!valid && memoryLimitError === true"
              color="primary"
              type="submit"
              prepend-icon="mdi-content-save"
              block
            >
              保存
            </v-btn>
          </v-col>
        </v-row>
      </v-form>
      <v-snackbar
        v-model="updated"
        color="success"
        :timeout="4000"
      >
        問題を更新しました。
      </v-snackbar>
    </v-card-text>
  </v-card>
</template>

<style scoped lang="scss"></style>
