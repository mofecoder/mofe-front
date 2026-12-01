<script setup lang="ts">
import { Doughnut } from 'vue-chartjs'
import type { ChartData, ChartOptions, TooltipItem } from 'chart.js'

const props = withDefaults(defineProps<{
  labels: string[]
  data: number[]
  // labels と同じ順の色
  colors: string[]
  height?: number
}>(), {
  height: 240
})

const { themeName, baseOptions, colors: themeColors } = useChartTheme()

const chartData = computed<ChartData<'doughnut'>>(() => ({
  labels: props.labels,
  datasets: [{
    data: props.data,
    backgroundColor: props.colors,
    // 隣り合う区切りに面の色の隙間を入れる
    borderColor: themeColors.value.surface ?? '#ffffff',
    borderWidth: 2
  }]
}))

const options = computed<ChartOptions<'doughnut'>>(() => {
  const base = baseOptions.value
  const total = props.data.reduce((a, b) => a + b, 0)
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    cutout: '60%',
    plugins: {
      legend: { position: 'right', labels: { color: base.color, boxWidth: 12 } },
      tooltip: {
        callbacks: {
          label: (item: TooltipItem<'doughnut'>) => {
            const value = Number(item.raw)
            const percent = total ? ((value / total) * 100).toFixed(1) : '0'
            return `${item.label}: ${value.toLocaleString()} (${percent} %)`
          }
        }
      }
    }
  }
})
</script>

<template>
  <div :style="{ height: `${height}px`, position: 'relative' }">
    <Doughnut
      :key="themeName"
      :data="chartData"
      :options="options"
    />
  </div>
</template>
