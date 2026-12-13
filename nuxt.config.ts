import { defineNuxtConfig } from 'nuxt/config'
import vuetify from 'vite-plugin-vuetify'

const nuxtConfig = defineNuxtConfig({
  devServer: {
    port: 8000
  },
  devtools: { enabled: true },
  alias: {
    'katex/contrib/auto-render': 'katex/dist/contrib/auto-render.js'
  },
  build: {
    transpile: [
      'vuetify',
      '@vuepic/vue-datepicker'
    ]
  },
  hooks: {
    'vite:extendConfig': (config) => {
      config.plugins!.push(vuetify())
    }
  },
  /*
   ** Nuxt.js modules
   */
  modules: [
    '@pinia/nuxt',
    '@vueuse/nuxt',
    '@nuxt/eslint',
    'dayjs-nuxt'
  ],
  eslint: {
    config: {
      // 整形は Prettier ではなく ESLint (stylistic) が行う
      stylistic: {
        indent: 2,
        quotes: 'single',
        semi: false,
        commaDangle: 'never',
        arrowParens: true,
        braceStyle: '1tbs'
      },
      // stylistic を有効にすると nuxt.config のキーの並べ替えも有効になるので、差分を整形だけに絞るため無効にする
      nuxt: { sortConfigKeys: false }
    }
  },
  vite: {
    ssr: {
      noExternal: ['vuetify']
    },
    optimizeDeps: {
      include: [
        // Vite の事前バンドルで useStack が分割されると、ダイアログ内のメニューや
        // セレクトが z-index 2000 に沈む (Vuetify 4 の既知問題) ため明示的に含める。
        'vuetify/components/VOverlay',
        'vuetify/components/VDialog',
        'vuetify/components/VMenu',
        'vuetify/components/VSelect',
        'vuetify/components/VTooltip',
        // CodeMirror の言語は遅延 import するので、開発時に初めて読み込むと事前バンドルがやり直しになり、
        // @codemirror/state が 2 つ読み込まれてエディタが動かなくなる。使うものを最初から含める
        // (言語を足したら app/utils/codeLanguages.ts と合わせてここにも足す)
        '@codemirror/state',
        '@codemirror/view',
        '@codemirror/commands',
        '@codemirror/language',
        '@codemirror/autocomplete',
        '@codemirror/search',
        '@codemirror/lint',
        '@codemirror/merge',
        '@codemirror/theme-one-dark',
        '@codemirror/lang-cpp',
        '@codemirror/lang-java',
        '@codemirror/lang-python',
        '@codemirror/lang-go',
        '@codemirror/lang-rust',
        '@codemirror/lang-php',
        '@codemirror/lang-javascript',
        '@codemirror/lang-markdown',
        '@codemirror/legacy-modes/mode/clike',
        '@codemirror/legacy-modes/mode/swift',
        '@codemirror/legacy-modes/mode/ruby',
        '@codemirror/legacy-modes/mode/fortran',
        '@codemirror/legacy-modes/mode/crystal',
        '@codemirror/legacy-modes/mode/perl',
        '@codemirror/legacy-modes/mode/shell'
      ]
    },
    define: {
      'process.env.DEBUG': false
    },
    css: {
      preprocessorOptions: {
        scss: {
          api: 'modern-compiler'
        }
      }
    }
  },
  runtimeConfig: {
    public: {
      apiBase: '',
      apiV4Base: '',
      gaTrackingId: ''
    }
  },
  routeRules: {
    '/privacy_policy': { prerender: true },
    // '/languages': { prerender: true },
    '/admin/**': { ssr: false },
    '/manage/**': { ssr: false },
    '/contests/*/projection': { ssr: false },
    '/contests/*/resolver': { ssr: false }
  },
  $development: {
    // `pnpm dev:prod` 用: 本番 API を dev サーバー経由で中継し、CORS を回避して本番データで UI を確認する。
    // ログインすると本番に書き込めてしまうので、閲覧だけに使う
    routeRules: {
      '/_prod/api/**': { proxy: 'https://api.mofecoder.com/api/**' },
      '/_prod/v4/**': { proxy: 'https://api.mofecoder.com/v4/**' }
    }
  },
  nitro: {
    compressPublicAssets: true,
    // nitro は node_modules を副作用なしとして tree-shaking するため、
    // 副作用 import の dayjs/locale/ja がサーバーバンドルから消えて SSR が英語表記になる。
    moduleSideEffects: ['dayjs/locale/']
  },
  future: {
    compatibilityVersion: 4
  },
  compatibilityDate: '2024-08-31',
  dayjs: {
    locales: ['ja'],
    defaultLocale: 'ja',
    plugins: ['duration']
  }
})

export default nuxtConfig
