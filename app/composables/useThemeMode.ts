import { useTheme } from 'vuetify'
import { THEME_COOKIE_NAME, THEME_COOKIE_OPTIONS } from '~/constants/cookies'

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
  const cookie = useCookie<ThemeMode | null>(THEME_COOKIE_NAME, THEME_COOKIE_OPTIONS)
  const mode = computed(() => THEME_MODES.find((m) => m.value === cookie.value)?.value ?? 'system')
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
    cookie.value = value
    apply()
  }

  return { mode, resolved, apply, setMode, isDark: computed(() => theme.current.value.dark) }
}
