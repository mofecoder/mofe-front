export type ToastColor = 'success' | 'error' | 'info' | 'warning'

export interface ToastItem {
  id: number
  text: string
  color: ToastColor
}

let nextId = 0

// 画面の下に出す通知。queue は 1 つで、app.vue の ToastHost が先頭から順に表示する。
// useState なので SSR と共有されるが、push するのはクライアントのイベントハンドラだけ。
// await の後は Nuxt のコンテキストを失うので、setup の直下で呼んで toast を持ち回ること。
export function useToast() {
  const queue = useState<ToastItem[]>('toast:queue', () => [])

  const push = (text: string, color: ToastColor) => {
    queue.value.push({ id: nextId++, text, color })
  }

  return {
    queue,
    success: (text: string) => push(text, 'success'),
    error: (text: string) => push(text, 'error'),
    info: (text: string) => push(text, 'info'),
    warning: (text: string) => push(text, 'warning')
  }
}
