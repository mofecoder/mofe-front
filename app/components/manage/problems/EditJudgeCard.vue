<script setup lang="ts">
import checkersRaw from '~/constants/checkers'
import { manageProblemsApi } from '~/utils/apis'
import { TLE_KNOCKOUT_WARNING } from '~/constants/tleKnockout'
import { INTERACTIVE_NO_INTERACTOR } from '~/constants/interactive'
import type { JudgeType } from '~/types/problems'

const toast = useToast()

const emits = defineEmits<{
  update: []
}>()

const checkers = checkersRaw.map((c) => ({
  title: `${c.description} (${c.fileName})`,
  value: c.value
}))
checkers.push({ title: 'カスタムチェッカー', value: 'custom' })

const checker = ref<string>('')
const file = ref<File | null>()

const props = defineProps<{
  problemId: number
}>()

const manageProblemsRepo = manageProblemsApi()
const { data: problem, refresh } = await useAsyncData(
  () => `manage:problem:${props.problemId}`,
  () => manageProblemsRepo.get(props.problemId)
)
const checkerPath = problem.value?.checkerPath
if (checkerPath) {
  const c = checkersRaw.find((c) => c.fileName === checkerPath.split('/')[1])
  checker.value = c ? c.value : 'custom'
}

const updateFile = (f: File | null) => (file.value = f)

const submit = async () => {
  if (checker.value === 'custom' && !file.value) {
    toast.error('カスタムチェッカーファイルを選択してください')
    return
  }
  const formData = new FormData()
  const type = checkersRaw.find((c) => c.value === checker.value)?.fileName
  if (type) formData.append('type', type)
  if (file.value) formData.append('file', file.value)
  await manageProblemsRepo.updateChecker(props.problemId, formData)
  emits('update')
}

// TLE ノックアウト（デフォルトは無効）。警告を出すために、テストケースのタブと同じキーでセットを取る
const { data: testcasesData } = await useAsyncData(
  () => `manage:testcases:${props.problemId}`,
  () => manageProblemsRepo.testcases(props.problemId)
)
const knockoutWarning = computed(
  () =>
    (testcasesData.value?.testcaseSets ?? []).some(
      (set) => set.aggregateType !== 'all'
    )
)
const knockoutSaving = ref(false)

const updateKnockout = async (value: boolean) => {
  knockoutSaving.value = true
  try {
    await manageProblemsRepo.updateTleKnockout(props.problemId, value)
    // キーが共通なので、ほかのタブの問題の情報も更新される
    await refresh()
  } catch (e) {
    toast.error(getErrorMessage(e, 'TLE ノックアウトの設定を保存できませんでした。'))
  } finally {
    knockoutSaving.value = false
  }
}

// 判定方式（通常 / インタラクティブ）
const judgeTypes: { title: string, value: JudgeType, color: string, icon: string }[] = [
  { title: '通常', value: 'batch', color: 'secondary', icon: 'mdi-file-document-outline' },
  { title: 'インタラクティブ', value: 'interactive', color: 'warning', icon: 'mdi-pipe' }
]
const interactive = computed(() => problem.value?.judgeType === 'interactive')
const judgeTypeSaving = ref(false)

const updateJudgeType = async (value: JudgeType) => {
  if (value === problem.value?.judgeType) return
  judgeTypeSaving.value = true
  try {
    await manageProblemsRepo.updateJudgeType(props.problemId, value)
    await refresh()
  } catch (e) {
    toast.error(getErrorMessage(e, '判定方式を保存できませんでした。'))
  } finally {
    judgeTypeSaving.value = false
  }
}

// interactor（インタラクティブ問題）
const interactorFile = ref<File | null>(null)
const interactorUploading = ref(false)

const uploadInteractor = async () => {
  if (!interactorFile.value) {
    toast.error('interactor のファイルを選択してください')
    return
  }
  const formData = new FormData()
  formData.append('file', interactorFile.value)
  interactorUploading.value = true
  try {
    await manageProblemsRepo.updateInteractor(props.problemId, formData)
    interactorFile.value = null
    await refresh()
  } catch (e) {
    toast.error(getErrorMessage(e, 'interactor をアップロードできませんでした。'))
  } finally {
    interactorUploading.value = false
  }
}

// ソースを取ってきてファイルとして保存する（チェッカーと interactor で共通）
const downloadSource = async (fetch: () => Promise<string>, fileName: string) => {
  let res: string
  try {
    res = await fetch()
  } catch (e) {
    toast.error(getErrorMessage(e, 'ダウンロードできませんでした。'))
    return
  }

  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([res], { type: 'text/x-c' }))
  a.download = fileName
  a.click()
  URL.revokeObjectURL(a.href)
}

const download = () =>
  downloadSource(
    () => manageProblemsRepo.downloadChecker(props.problemId),
    `checker-${props.problemId}.cpp`
  )

const downloadInteractor = () =>
  downloadSource(
    () => manageProblemsRepo.downloadInteractor(props.problemId),
    `interactor-${props.problemId}.cpp`
  )
</script>

<template>
  <v-container>
    <template v-if="problem">
      <h3 class="mb-2">
        ジャッジ方式
      </h3>
      <v-btn-toggle
        :model-value="problem.judgeType"
        class="mb-6"
        variant="outlined"
        size="large"
        mandatory
        divided
        :disabled="judgeTypeSaving"
        @update:model-value="updateJudgeType($event)"
      >
        <v-btn
          v-for="t in judgeTypes"
          :key="t.value"
          :value="t.value"
          :color="t.color"
          :prepend-icon="t.icon"
        >
          {{ t.title }}
        </v-btn>
      </v-btn-toggle>
    </template>

    <template v-if="interactive">
      <v-alert
        v-if="!problem?.interactorPath"
        class="mb-4"
        type="warning"
        variant="tonal"
      >
        {{ INTERACTIVE_NO_INTERACTOR }}
      </v-alert>
      <v-expansion-panels class="mb-4">
        <ManageProblemsInteractiveHelpExpansionPanel />
      </v-expansion-panels>
      <p class="body2">
        コンパイル時間短縮のため、無駄なヘッダー (特に
        <code>bits/stdc++.h</code>) の include は控えてください。
      </p>
      <v-file-input
        v-model="interactorFile"
        label="interactor のファイル"
        accept=".cc,.cpp"
      />
      <v-btn
        color="primary"
        block
        prepend-icon="mdi-upload"
        :loading="interactorUploading"
        @click="uploadInteractor"
      >
        interactor をアップロード
      </v-btn>
      <v-btn
        v-if="problem?.interactorPath"
        class="mt-4"
        color="secondary"
        block
        prepend-icon="mdi-download"
        @click="downloadInteractor"
      >
        interactor をダウンロード
      </v-btn>
    </template>

    <template v-else>
      <v-alert
        class="mb-2"
        variant="tonal"
        type="info"
      >
        <v-alert-title>ジャッジの設定方法</v-alert-title>
        <p class="body1">
          デフォルトチェッカーまたはカスタムチェッカーを利用することができます。
        </p>
        <p class="body1">
          デフォルトチェッカーは
          <a
            href="https://github.com/MikeMirzayanov/testlib/blob/master/checkers"
            target="_blank"
          >testlib のサンプル</a>
          を利用しています。
        </p>
        <p class="body1">
          カスタムチェッカーを利用する場合は，testlib を使って作成してください。
          (サンプルを参考にしてください)
        </p>
      </v-alert>

      <v-expansion-panels class="mb-4">
        <v-expansion-panel class="description">
          <v-expansion-panel-title>用語の説明</v-expansion-panel-title>
          <v-expansion-panel-text>
            <p class="body2">
              「チェッカー」:ユーザのプログラムの出力に対して，正誤を判定するプログラムのこと.
            </p>
            <p class="body2">
              「トークン」:
              出力の文字列を空白区切りで分けた，それぞれの項目のこと．
            </p>
            <p class="body2">
              トークンに分ける際，空白の種類の違いは無視されます．
            </p>
          </v-expansion-panel-text>
        </v-expansion-panel>
        <v-expansion-panel class="description">
          <v-expansion-panel-title>
            カスタムチェッカーの独自動作について（動的点数設定など）
          </v-expansion-panel-title>
          <v-expansion-panel-text>
            <v-alert
              class="mb-2"
              variant="tonal"
              title="動的点数設定について"
              type="warning"
            >
              次の方法で、テストケースセットごとの点数を動的に設定できます。<br>
              <ol class="mt-1 mb-2">
                <li>
                  テストケースセットの「集計方法」を「合計」「最大」「最小」のいずれかに設定する。
                </li>
                <li>
                  カスタムチェッカーを選択し、チェッカーでは標準出力に
                  <code>MofeJudge::Score(0)</code>
                  と（文字列で）1行で出力する。（<code>0</code>
                  の部分に点数を入れる）
                </li>
              </ol>
              「合計」の場合はセット内のテストケースに対する点数の合計値、
              「最大」では最大値、「最小」では最小値が点数になります。<br>
              出力しなかったケースについては集計対象外となり、対象ケースが 1
              つも存在しない場合には 0 点となります。<br>
              設定した配点については表示のみとなり、集計には利用されません。
              （設定によっては点数が配点を超えることがあります）。<br>
              提出自体に対する点数は、テストケースセットごとの点数の合計です。<br>
              TLE / OLE / QLE / RE
              となった場合（チェッカーで設定した場合も含む）は、 当該ケースは 0
              点となります。<br>
              TLE ノックアウトによりスキップされたケースは集計に含まれません。<br>
              ※複数回出力したときの動作は未定義です。
            </v-alert>
            <v-alert
              class="mb-4"
              variant="tonal"
              color="info"
            >
              カスタムチェッカーにて標準出力に
              <code>MofeJudge::Status(QLE)</code>
              と1行に出力すると、テストケースの結果を QLE にすることができます。
              （そのほかに OLE と WA に対応）<br>
              ※複数回出力したときの動作は未定義です。
            </v-alert>
          </v-expansion-panel-text>
        </v-expansion-panel>
      </v-expansion-panels>
      <v-select
        v-model="checker"
        class="select-checker"
        :items="checkers"
        label="チェッカーを選択"
      />
      <template v-if="checker === 'custom'">
        <p class="body2">
          コンパイル時間短縮のため、無駄なヘッダー (特に
          <code>bits/stdc++.h</code>) の include は控えてください。
        </p>
        <v-file-input
          label="チェッカーファイル"
          accept=".cc,.cpp"
          @change="updateFile($event.target.files[0] || null)"
        />
      </template>
      <v-btn
        color="primary"
        block
        prepend-icon="mdi-content-save"
        @click="submit"
      >
        保存
      </v-btn>
      <v-btn
        class="mt-4"
        color="secondary"
        block
        prepend-icon="mdi-download"
        @click="download"
      >
        チェッカーファイルをダウンロード
      </v-btn>
    </template>

    <template v-if="problem">
      <v-divider class="my-6" />
      <h3 class="mb-2">
        TLE ノックアウト
      </h3>
      <p class="text-body-medium mb-2">
        ユーザが提出ごとに選択できます。
        TLE が出た後は部分点の得られるテストケースだけを実行します。
      </p>
      <v-alert
        v-if="knockoutWarning"
        class="mt-2"
        type="warning"
        variant="tonal"
        density="compact"
      >
        {{ TLE_KNOCKOUT_WARNING }}
      </v-alert>
      <v-switch
        :model-value="problem.tleKnockout === true"
        label="TLE ノックアウトを有効化"
        color="warning"
        hide-details
        :loading="knockoutSaving"
        :disabled="knockoutSaving"
        @update:model-value="updateKnockout($event === true)"
      />
    </template>
  </v-container>
</template>

<style scoped lang="scss"></style>
