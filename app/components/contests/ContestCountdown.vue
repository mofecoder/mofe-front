<script setup lang="ts">
// コンテストのヘッダーに出す、開始まで / 終了までの残り時間と、進み具合のバー。
// 時刻はクライアントだけで決まるので、呼び出し側で <ClientOnly> に入れること (SSR とずれるため)。
const props = defineProps<{
  startAt: string
  endAt: string
}>()

const now = useNow({ interval: 1000 })

const start = computed(() => new Date(props.startAt).getTime())
const end = computed(() => new Date(props.endAt).getTime())

const phase = computed<'before' | 'running' | 'after'>(() => {
  const t = now.value.getTime()
  if (t < start.value) return 'before'
  if (t < end.value) return 'running'
  return 'after'
})

// 開始前は 0%、終了後は 100%
const progress = computed(() => {
  if (phase.value === 'before') return 0
  if (phase.value === 'after') return 100
  return ((now.value.getTime() - start.value) / (end.value - start.value)) * 100
})

const pad = (n: number) => String(n).padStart(2, '0')

// 残り時間を「2日 03:04:05」の形にする
function format(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const days = Math.floor(total / 86400)
  const h = Math.floor((total % 86400) / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${days > 0 ? `${days}日 ` : ''}${pad(h)}:${pad(m)}:${pad(s)}`
}

const label = computed(() => {
  if (phase.value === 'before') {
    return { title: '開始まで', time: format(start.value - now.value.getTime()) }
  }
  if (phase.value === 'running') {
    return { title: '終了まで', time: format(end.value - now.value.getTime()) }
  }
  return { title: '終了', time: '' }
})

// 終了 5 分前からは色を変えて知らせる
const color = computed(() => {
  if (phase.value === 'before') return 'info'
  if (phase.value === 'after') return 'grey'
  return end.value - now.value.getTime() <= 5 * 60 * 1000 ? 'error' : 'success'
})
</script>

<template>
  <div class="countdown">
    <div class="countdown__text">
      <span class="countdown__title">{{ label.title }}</span>
      <span
        v-if="label.time"
        class="countdown__time"
      >{{ label.time }}</span>
    </div>
    <v-progress-linear
      class="countdown__bar"
      :model-value="progress"
      :color="color"
      height="4"
      aria-label="コンテストの進み具合"
    />
  </div>
</template>

<style scoped lang="scss">
.countdown {
  line-height: 1.2;
  text-align: right;
  white-space: nowrap;

  &__title {
    font-size: 0.7rem;
    margin-right: 0.4em;
  }

  &__time {
    font-size: 1rem;
    font-weight: bold;
    font-variant-numeric: tabular-nums;
  }

  &__bar {
    margin-top: 2px;
    border-radius: 2px;
  }
}
</style>
