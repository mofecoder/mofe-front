// GET /api/languages の要素（元は judge の languages.toml）
export interface LanguageAlias {
  // 過去の提出の lang の値（例: cpp23_gcc:12.2.0）
  lang: string
  // そのときの表示名
  name: string
}

export interface Language {
  // 提出のときに送る lang（例: cpp23）
  key: string
  name: string
  group: string
  groupName: string
  mime: string
  // false は過去の提出の表示だけに使う旧言語
  active: boolean
  // 旧ジャッジがジャッジする言語（新旧のジャッジの並行運用のあいだだけある）。
  // コマンドとライブラリは旧ジャッジのもの（Text と dc はコンパイルが null）。デバッグ提出はできない
  legacy: boolean
  libraries: string
  aliases: LanguageAlias[]
  compileCommand: string | null
  runCommand: string | null
}
