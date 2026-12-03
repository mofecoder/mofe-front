const STORAGE_KEY = 'mofe:browser-notification'

/**
 * お知らせをブラウザの通知でも知らせる。許可はユーザーが明示的にオンにしたときだけ求める。
 */
export function useBrowserNotification() {
  const supported = import.meta.client && 'Notification' in window
  // ページとレイアウトなど、複数のインスタンスで同じ設定を共有する (SSR では常に false)
  const enabled = useState<boolean>('browser-notification', () => false)

  onMounted(() => {
    enabled.value =
      supported && Notification.permission === 'granted' && localStorage.getItem(STORAGE_KEY) === 'true'
  })

  async function setEnabled(value: boolean) {
    if (!supported) return
    if (value && Notification.permission !== 'granted') {
      if ((await Notification.requestPermission()) !== 'granted') return
    }
    enabled.value = value
    localStorage.setItem(STORAGE_KEY, String(value))
  }

  function notify(title: string, body: string) {
    // ブラウザ側で許可を取り消されていると例外になるので、許可も確認する
    if (enabled.value && supported && Notification.permission === 'granted') {
      new Notification(title, { body })
    }
  }

  return { supported, enabled, setEnabled, notify }
}
