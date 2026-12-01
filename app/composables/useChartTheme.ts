import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip
} from 'chart.js'
import { useTheme } from 'vuetify'

// ダッシュボードのグラフで使う部品だけを登録する
let registered = false
function registerChartParts() {
  if (registered) return
  Chart.register(
    ArcElement,
    BarElement,
    CategoryScale,
    Legend,
    LinearScale,
    LineElement,
    PointElement,
    Tooltip
  )
  registered = true
}

// グラフの色を Vuetify のテーマから取る。テーマを切り替えると computed が変わり、グラフも描き直す
export function useChartTheme() {
  registerChartParts()
  const theme = useTheme()
  const colors = computed(() => theme.current.value.colors)
  const themeName = computed(() => theme.name.value)

  // 軸・目盛り・凡例は文字色、グリッドは文字色を薄くしたもの
  const baseOptions = computed(() => {
    const text = colors.value['on-surface'] ?? '#000000'
    return {
      color: text,
      grid: withAlpha(text, 0.12),
      tick: withAlpha(text, 0.7)
    }
  })

  // 系列の色。順番は固定 (系列が減っても色は変わらない)
  const seriesColors = computed(() => [
    colors.value.primary,
    colors.value.info,
    colors.value.secondary,
    colors.value.success
  ].filter((c): c is string => !!c))

  return { colors, themeName, baseOptions, seriesColors }
}

// #rrggbb に透明度を付ける
export function withAlpha(hex: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex)
  if (!m) return hex
  const n = Number.parseInt(m[1]!, 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}
