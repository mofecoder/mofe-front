<script setup lang="ts">
import { Line } from 'vue-chartjs'
import type { ChartData, ChartOptions, TooltipItem } from 'chart.js'

export type LineSeries = {
  label: string
  data: number[]
  color?: string
}

const props = withDefaults(defineProps<{
  labels: string[]
  series: LineSeries[]
  height?: number
  formatValue?: (value: number) => string
}>(), {
  height: 240,
  formatValue: undefined
})

const { themeName, baseOptions, seriesColors } = useChartTheme()

const data = computed<ChartData<'line'>>(() => ({
  labels: props.labels,
  datasets: props.series.map((s, i) => {
    const color = s.color ?? seriesColors.value[i % seriesColors.value.length]
    return {
      label: s.label,
      data: s.data,
      borderColor: color,
      backgroundColor: color,
      borderWidth: 2,
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0.2
    }
  })
}))

const options = computed<ChartOptions<'line'>>(() => {
  const base = baseOptions.value
  const format = props.formatValue ?? ((v: number) => v.toLocaleString())
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: 'index', intersect: false },
    color: base.color,
    plugins: {
      legend: { display: props.series.length > 1, labels: { color: base.color, boxWidth: 12 } },
      tooltip: {
        callbacks: {
          label: (item: TooltipItem<'line'>) => `${item.dataset.label}: ${format(item.parsed.y ?? 0)}`
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: base.tick, maxRotation: 0, autoSkip: true }
      },
      y: {
        beginAtZero: true,
        grid: { color: base.grid },
        ticks: { color: base.tick, precision: 0, callback: (value) => format(Number(value)) }
      }
    }
  }
})
</script>

<template>
  <div :style="{ height: `${height}px`, position: 'relative' }">
    <Line
      :key="themeName"
      :data="data"
      :options="options"
    />
  </div>
</template>
