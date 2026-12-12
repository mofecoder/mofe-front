<script setup lang="ts">
const props = defineProps<{
  problemId: number
}>()

const { data: problem } = await useManagedProblem(() => props.problemId)
</script>

<template>
  <div class="ma-4">
    <ProblemsViewProblemCard
      v-if="problem"
      :id="problem.id"
      :problem="problem"
    />
  </div>
</template>

<style scoped lang="scss"></style>
