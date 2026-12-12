import type { MaybeRefOrGetter } from 'vue'
import { manageProblemsApi } from '~/utils/apis'

export function useManagedProblem(problemId: MaybeRefOrGetter<number>) {
  const repo = manageProblemsApi()
  return useAsyncData(
    () => `manage:problem:${toValue(problemId)}`,
    () => repo.get(toValue(problemId))
  )
}
