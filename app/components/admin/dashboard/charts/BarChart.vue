<script setup lang="ts">
import { Bar } from 'vue-chartjs'
import type { ChartData, ChartOptions, TooltipItem } from 'chart.js'

export type BarSeries = {
  label: string
  data: number[]
  // 省略すると系列の順番で色を決める
  color?: string
}

const props = withDefaults(defineProps<{
  labels: string[]
  series: BarSeries[]
  height?: number
  stacked?: boolean
  // 目盛りとツールチップの値の表し方 (デフォルトは整数)
  formatValue?: (value: number) => string
}>(), {
  height: 240,
  stacked: false,
  formatValue: undefined
})

const { themeName, baseOptions, seriesColors } = useChartTheme()

const data = computed<ChartData<'bar'>>(() => ({
  labels: props.labels,
  datasets: props.series.map((s, i) => {
    const color = s.color ?? seriesColors.value[i % seriesColors.value.length]
    return {
      label: s.label,
      data: s.data,
      backgroundColor: color,
      borderRadius: 4,
      borderSkipped: 'start',
      maxBarThickness: 24
    }
  })
}))

const options = computed<ChartOptions<'bar'>>(() => {
  const base = baseOptions.value
  const format = props.formatValue ?? ((v: number) => v.toLocaleString())
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: 'index', intersect: false },
    color: base.color,
    plugins: {
      // 系列が 1 つなら凡例は出さない (見出しで分かる)
      legend: { display: props.series.length > 1, labels: { color: base.color, boxWidth: 12 } },
      tooltip: {
        callbacks: {
          label: (item: TooltipItem<'bar'>) => `${item.dataset.label}: ${format(item.parsed.y ?? 0)}`
        }
      }
    },
    scales: {
      x: {
        stacked: props.stacked,
        grid: { display: false },
        ticks: { color: base.tick, maxRotation: 0, autoSkip: true }
      },
      y: {
        stacked: props.stacked,
        beginAtZero: true,
        grid: { color: base.grid },
        ticks: {
          color: base.tick,
          precision: 0,
          callback: (value) => format(Number(value))
        }
      }
    }
  }
})
</script>

<template>
  <div :style="{ height: `${height}px`, position: 'relative' }">
    <Bar
      :key="themeName"
      :data="data"
      :options="options"
    />
  </div>
</template>
