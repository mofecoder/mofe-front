# cafecoder-front

> CafeCoder frontend

## Build Setup

``` bash
# install dependencies
$ yarn install

# serve with hot reload at localhost:3000
$ yarn dev
```

## Stub of Backend API
Please clone and run from [here](https://github.com/kichi2004/cafecoder-stub)!

For detailed explanation on how things work, check out [Nuxt.js docs](https://nuxtjs.org).

## 問題ごとのメモリ制限

問題の作成画面と編集画面の「問題概要」で、512〜3072 MB の範囲で 128 MB 刻みに指定できる。新規問題の初期値は 1024 MB。問題の表示確認とコンテスト内の問題ページに設定値を表示する。旧 API が設定値を返さない場合は、問題ページでは 1024 MB と表示し、編集時はこの項目を送信しない。

入力欄の編集可否は Rails の `GET /api/problems/settings` に従う。解禁前やロールバック後も現在の値を表示する。新旧並行運用中は 1024 MB 以外の問題で旧言語を選べない。再ジャッジの拒否理由と対象件数は API のエラーメッセージを表示する。
