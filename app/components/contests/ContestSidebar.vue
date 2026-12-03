<script lang="ts" setup>
import type { ContestDetail } from '~/types/contest'

const props = defineProps<{
  contest: ContestDetail
  contestName: string
  unreadClarifications: number
  isTeamRegistration: boolean
}>()
// defineModel が生成する prop に既定値は不要（ルール側が対応していないための誤検知）

const opened = defineModel<string[]>('opened')
const dayjs = useDayjs()

// コードテストは新しいジャッジの言語だけ。使える言語が無い（MOFE_JUDGE_LANGUAGES=old）ときは出さない
const { activeLanguages } = useLanguages()
const codeTestAvailable = computed(() =>
  activeLanguages.value.some((l) => !l.legacy)
)

const afterContest = computed(() => {
  return props.contest && dayjs(props.contest.endAt).isBefore(Date())
})

const colors = {
  admin: undefined,
  writer: 'deep-purple-darken-1',
  tester: 'teal-darken-3'
}

const tasks = computed(() => {
  if (!props.contest?.tasks) return []
  const writtenAll = new Map(props.contest.writtenTasks.map((x) => [x.slug, x]))
  const ret = []
  for (const task of props.contest.tasks) {
    const written = writtenAll.get(task.slug)
    ret.push({
      ...task,
      written,
      color: written
        ? colors[written.role]
        : task.accepted
          ? 'green-darken-4'
          : undefined
    })
  }
  return ret
})
</script>

<template>
  <v-list
    v-model:opened="opened"
    color="primary"
  >
    <v-list-item
      :to="`/contests/${contestName}`"
      exact
      prepend-icon="mdi-home-outline"
      title="トップ"
    />
    <v-list-item
      :to="`/contests/${contestName}/tasks`"
      exact
      prepend-icon="mdi-format-list-bulleted"
      title="問題"
    />
    <v-list-group
      v-if="contest"
      v-show="contest.tasks && contest.tasks.length"
      value="Problems"
    >
      <template #activator="{ props: p }">
        <v-list-item
          v-bind="p"
          prepend-icon="mdi-magnify"
          title="問題一覧"
        />
      </template>
      <v-list-item
        v-for="task in tasks"
        :key="task.slug"
        :to="`/contests/${contestName}/tasks/${task.slug}`"
        density="compact"
        :prepend-icon="
          task.position.length == 1
            ? `mdi-alpha-${task.position.toLowerCase()}-box`
            : 'mdi-pound-box-outline'
        "
        :base-color="task.color"
        :title="(task.written ? `#${task.written.id} ` : '') + task.name"
        :subtitle="task.difficulty"
      />
    </v-list-group>
    <v-list-item
      :to="`/contests/${contestName}/clarifications`"
      prepend-icon="mdi-comment-question-outline"
      title="質問・お知らせ"
    >
      <template
        v-if="unreadClarifications"
        #append
      >
        <v-badge
          color="primary"
          inline
          :content="unreadClarifications"
        />
      </template>
    </v-list-item>
    <v-list-item
      :to="`/contests/${contestName}/submissions`"
      :disabled="
        !contest ||
          (!afterContest && !contest.isWriterOrTester && !contest.isAdmin)
      "
      prepend-icon="mdi-list-status"
      title="すべての提出"
    />
    <v-list-item
      :to="`/contests/${contestName}/submissions/me`"
      exact
      prepend-icon="mdi-account-details"
      title="自分の提出"
    />
    <v-list-item
      v-if="isTeamRegistration"
      :to="`/contests/${contestName}/submissions/team`"
      exact
      prepend-icon="mdi-account-group"
      title="チームの提出"
    />
    <v-list-item
      v-if="codeTestAvailable"
      :to="`/contests/${contestName}/code_test`"
      prepend-icon="mdi-console"
      title="コードテスト"
    />
    <v-list-item
      :to="`/contests/${contestName}/standings`"
      prepend-icon="mdi-sort-variant"
      title="順位表"
    />
    <v-list-item
      v-if="afterContest || contest.hasEditorials"
      :to="contest.hasEditorials ? `/contests/${contestName}/editorial` : undefined"
      :disabled="!contest.hasEditorials"
      prepend-icon="mdi-file-document-outline"
      title="解説"
    />
  </v-list>
</template>

<style scoped lang="scss">
.clarifications-unread {
  display: inline-block;
  background: mediumblue;
  color: white;
  border-radius: 8px;
  width: 2em;
  text-align: center;
  margin-left: 0.4em;
}
</style>
