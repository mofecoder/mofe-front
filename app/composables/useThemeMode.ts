import { useTheme } from 'vuetify'

export type ThemeMode = 'light' | 'dark' | 'system'

export const THEME_MODES: { value: ThemeMode, title: string, icon: string }[] = [
  { value: 'light', title: 'ライト', icon: 'mdi-white-balance-sunny' },
  { value: 'dark', title: 'ダーク', icon: 'mdi-weather-night' },
  { value: 'system', title: 'システム', icon: 'mdi-theme-light-dark' }
]

// テーマの選択 (ライト / ダーク / システム) を cookie に保存する。
// SSR で cookie が読めるときは、最初の HTML からそのテーマで出す (ちらつかない)。
// 読めないとき (cookie が届かないホスティング) や「システム」のときは、plugins/vuetify.ts がライトで出して、
// マウントの後にこの composable の apply() で切り替える (ハイドレーションの不一致を避けるため)。
export function useThemeMode() {
  const mode = useCookie<ThemeMode>('theme', {
    default: () => 'system',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    path: '/',
    secure: !import.meta.dev
  })
  const theme = useTheme()

  // OS の設定 (リアクティブ。SSR では false だが、apply() はマウントの後にしか呼ばない)
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')

  // 今のモードで出すテーマの名前
  const resolved = computed<'light' | 'dark'>(() => {
    if (mode.value === 'dark') return 'dark'
    if (mode.value === 'light') return 'light'
    return systemDark.value ? 'dark' : 'light'
  })

  const apply = () => {
    theme.change(resolved.value)
  }

  const setMode = (value: ThemeMode) => {
    mode.value = value
    apply()
  }

  return { mode, resolved, apply, setMode, isDark: computed(() => theme.current.value.dark) }
}
