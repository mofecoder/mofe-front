export interface ConfirmOptions {
  title: string
  text?: string
  // 確認ボタンの色 (削除などは 'error')
  color?: string
  // 確認ボタンの文言
  confirmText?: string
}

interface ConfirmState extends ConfirmOptions {
  open: boolean
  resolve?: (value: boolean) => void
}

// 確認ダイアログ。`if (!(await confirm({ title: '削除しますか？' }))) return` の形で使う。
// ダイアログは app.vue の ConfirmDialog が 1 つだけ表示する。
// await の後は Nuxt のコンテキストを失うので、setup の直下で呼んで confirm を持ち回ること。
export function useConfirm() {
  const state = useState<ConfirmState>('confirm:state', () => ({
    open: false,
    title: ''
  }))

  const confirm = (options: ConfirmOptions): Promise<boolean> => {
    // 開いている途中でもう一度呼ばれたら、前のものはキャンセル扱いにする
    state.value.resolve?.(false)
    return new Promise((resolve) => {
      state.value = { ...options, open: true, resolve }
    })
  }

  return { state, confirm }
}
