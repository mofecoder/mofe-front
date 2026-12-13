<script setup lang="ts">
definePageMeta({
  layout: 'contest'
})

const { contest, contestName } = useContest()

useHead(() => ({
  title: `問題 - ${contest.value?.name}`,
  titleTemplate: null
}))

const subtitle = (slug: string, diff: string) => {
  const task = contest.value?.writtenTasks.find((x) => x.slug === slug)
  return task ? `#${task.id} / ${diff}` : diff
}
</script>

<template>
  <div>
    <template v-if="contest">
      <v-alert
        v-if="!contest.tasks"
        type="warning"
      >
        問題はまだ公開されていません。
      </v-alert>
      <v-container
        v-else
        class="pa-0"
        fluid
      >
        <v-card
          max-width="600px"
          class="mx-auto"
        >
          <v-list rounded>
            <v-list-subheader>問題一覧</v-list-subheader>
            <v-list-item
              v-for="problem in contest.tasks"
              :key="problem.slug"
              :to="`/contests/${contestName}/tasks/${problem.slug}`"
              :title="problem.name"
              :subtitle="subtitle(problem.slug, problem.difficulty)"
              :base-color="problem.accepted ? 'accepted' : undefined"
              density="comfortable"
            >
              <template #prepend>
                <v-icon
                  v-if="/^[a-z]$/i.test(problem.position)"
                  :icon="`mdi-alpha-${problem.position.toLowerCase()}-box`"
                />
                <span
                  v-else
                  class="me-4 font-weight-bold"
                >{{ problem.position }}</span>
              </template>
              <template #append>
                <span class="text-medium-emphasis">({{ problem.points }})</span>
              </template>
            </v-list-item>
          </v-list>
        </v-card>
      </v-container>
    </template>
  </div>
</template>
