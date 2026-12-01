import type { ConfigType } from 'dayjs'

const dayjs = useDayjs()

export function formatDate(date: ConfigType, second = true): string {
  const dt = dayjs(date)
  const timeFormat = second ? 'HH:mm:ss' : 'HH:mm'
  return dt.year() === dayjs().year()
    ? dt.format(`MM/DD ${timeFormat}`)
    : dt.format(`YYYY/MM/DD ${timeFormat}`)
}

// バイト数を B / KiB / MiB / GiB で表す
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KiB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MiB`
  return `${(n / 1024 ** 3).toFixed(2)} GiB`
}

// 経過時間 (秒) を「1.2 秒」「3 分 20 秒」「2 時間 5 分」のように表す
export function formatDuration(sec: number): string {
  if (sec < 60) return `${sec < 10 ? sec.toFixed(1) : Math.floor(sec)} 秒`
  const s = Math.floor(sec)
  if (s < 3600) return `${Math.floor(s / 60)} 分 ${s % 60} 秒`
  if (s < 86400) return `${Math.floor(s / 3600)} 時間 ${Math.floor((s % 3600) / 60)} 分`
  return `${Math.floor(s / 86400)} 日 ${Math.floor((s % 86400) / 3600)} 時間`
}
