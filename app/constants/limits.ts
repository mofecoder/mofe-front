// 問題のメモリ制限 (MB)。backend の problem には持たせていないので、ジャッジの固定値をここに置く
export const MEMORY_LIMIT_MB = 1024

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
