import type { CodeTest, CreateCodeTestParams } from '~/types/codeTest'

// コードテスト (v4)
export const codeTestsApi = () => {
  const api = useNuxtApp().$apiV4
  return {
    create: (params: CreateCodeTestParams) =>
      api<CodeTest>('/code_tests', {
        method: 'POST',
        body: { codeTest: params }
      }),
    show: (id: number) => api<CodeTest>(`/code_tests/${id}`)
  }
}
