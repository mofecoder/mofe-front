import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { aliases, mdi } from 'vuetify/iconsets/mdi'
import '@mdi/font/css/materialdesignicons.css'
import DayJsAdapter from '@date-io/dayjs'
import { ja } from 'vuetify/locale'
import { THEME_COOKIE_NAME, THEME_COOKIE_OPTIONS } from '~/constants/cookies'

export default defineNuxtPlugin((nuxtApp) => {
  // 最初に描くテーマ。SSR では cookie に保存した選択 (ライト / ダーク) を使い、クライアントはその値を payload から受け取る。
  // 「システム」を選んでいるとき、または cookie がサーバーに届かないときは 'light' で描き、
  // マウントの後に app.vue の useThemeMode().apply() で切り替える (ハイドレーションの不一致を避けるため)。
  // Vuetify 4 の既定は 'system' (OS 設定追従) だが、SSR とクライアントで初期値が変わってしまうので使わない。
  const savedMode = useCookie<string | null>(THEME_COOKIE_NAME, { ...THEME_COOKIE_OPTIONS, readonly: true })
  const initialTheme = useState<'light' | 'dark'>('theme:initial', () =>
    savedMode.value === 'dark' ? 'dark' : 'light'
  )

  const vuetify = createVuetify({
    ssr: true,
    theme: {
      defaultTheme: initialTheme.value,
      themes: {
        light: {
          colors: { 'header': '#FBE9E7', 'footer': '#EEEEEE', 'contest-header': '#DCEDC8' }
        },
        dark: {
          colors: { 'header': '#3E2723', 'footer': '#1E1E1E', 'contest-header': '#1F3322' }
        }
      }
    },
    components: {
      ...components
    },
    directives,
    icons: {
      defaultSet: 'mdi',
      aliases,
      sets: { mdi }
    },
    date: {
      adapter: DayJsAdapter
    },
    locale: {
      locale: 'ja',
      messages: { ja }
    }
  })

  nuxtApp.vueApp.use(vuetify)
})
