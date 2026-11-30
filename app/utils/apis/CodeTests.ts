import type {
  CodeTest,
  CreateCodeTestParams,
  LatestCodeTestResponse
} from '~/types/codeTest'

// コードテスト (v4)
export const codeTestsApi = () => {
  const api = useNuxtApp().$apiV4
  return {
    create: (params: CreateCodeTestParams) =>
      api<CodeTest>('/code_tests', {
        method: 'POST',
        body: { codeTest: params }
      }),
    show: (id: number) => api<CodeTest>(`/code_tests/${id}`),
    // コンテストでの自分の最新のコードテスト（query は自動で変換されないので snake_case で書く）
    latest: (contestSlug: string) =>
      api<LatestCodeTestResponse>('/code_tests/latest', {
        query: { contest_slug: contestSlug }
      })
  }
}
