export const DEFAULT_TIME_LIMIT_MS = 2000

// 問題のメモリ制限 (MB)。backend の既定値と Limits に揃える
export const DEFAULT_MEMORY_LIMIT_MB = 1024
export const MIN_MEMORY_LIMIT_MB = 512
export const MAX_MEMORY_LIMIT_MB = 3072
export const MEMORY_LIMIT_STEP_MB = 128

export function memoryLimitRule(value: string | null): true | string {
  const limit = Number(value)
  if (value && /^\d+$/.test(value) && limit >= MIN_MEMORY_LIMIT_MB &&
    limit <= MAX_MEMORY_LIMIT_MB && limit % MEMORY_LIMIT_STEP_MB === 0) {
    return true
  }
  return `${MIN_MEMORY_LIMIT_MB}〜${MAX_MEMORY_LIMIT_MB} MB の範囲で ${MEMORY_LIMIT_STEP_MB} MB 刻みの整数を入力してください。`
}

// 入力サイズの上限。backend の Limits (app/models/limits.rb) と揃える
// 提出・コードテストのソース (バイト)
export const MAX_SOURCE_BYTES = 256 * 1024
// 質問・回答 (文字)
export const MAX_QUESTION_CHARS = 255
export const MAX_ANSWER_CHARS = 255
// お知らせ (文字)
export const MAX_ANNOUNCEMENT_CHARS = 2000
// 問題の解説 (文字)
export const MAX_EDITORIAL_CHARS = 20000

// ソースが大きすぎるときのメッセージ。問題なければ null
export function sourceSizeError(source: string): string | null {
  if (new Blob([source]).size > MAX_SOURCE_BYTES) {
    return `ソースが大きすぎます。${MAX_SOURCE_BYTES / 1024} KiB 以下にしてください。`
  }
  return null
}
