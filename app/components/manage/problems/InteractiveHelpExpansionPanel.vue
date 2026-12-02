<script setup lang="ts">
import { SAMPLE_INTERACTOR } from '~/constants/interactive'

const scoreLine = 'tout << "MofeJudge::Score(" << n << ")" << std::endl;'
const qleLine = 'tout << "MofeJudge::Status(QLE)" << std::endl;'
</script>

<template>
  <v-expansion-panel title="interactor の書き方">
    <template #text>
      <p>
        interactor は C++ と testlib で書きます（コンパイルはチェッカーと同じ g++ と testlib）。
        最初に <code>registerInteraction(argc, argv);</code> を呼んでください。
      </p>
      <ul class="my-2 ml-6">
        <li><code>inf</code>: テストケースの入力ファイル</li>
        <li>
          <code>ans</code>: テストケースの出力ファイル（使わなければ空でよいですが、ファイルは必要です）
        </li>
        <li><code>ouf</code>: 提出の出力（<code>ouf.readInt()</code> などで読む）</li>
        <li>
          <code>std::cout</code>: 提出への入力（<strong>書くたびに <code>std::endl</code> か
            <code>fflush(stdout)</code> で flush する</strong>）
        </li>
        <li>
          <code>tout</code>: 結果のファイル。点数は <code>{{ scoreLine }}</code>、
          質問回数の超過は <code>{{ qleLine }}</code>（その後 <code>quitf(_wa, …)</code>）
        </li>
      </ul>

      <h4 class="mt-4">
        結果
      </h4>
      <ul class="my-2 ml-6">
        <li><code>quitf(_ok, …)</code> で AC</li>
        <li><code>quitf(_wa, …)</code> で WA（tout に Status があればそれ）</li>
        <li>
          <code>quitf(_fail, …)</code> は interactor の誤りとして IE（運営に通知されます）。
          interactor が異常終了したり、CPU 10 秒・メモリ 1 GiB を超えたりしても IE。tout は 64 KiB まで。
        </li>
        <li>
          結果の優先順位: 提出の TLE / MLE → interactor の WA → 提出の RE → AC。
          提出が途中で終わって interactor が読めなくなった（EOF）、書けなくなったときも WA です。
        </li>
        <li>
          部分点にするときは、<code>quitf</code> の前に tout に Score を書きます（テストケースセットの集計が「合計」などのとき）。
        </li>
      </ul>

      <h4 class="mt-4">
        時間制限
      </h4>
      <p>
        時間制限は提出の時間で、<strong>interactor の処理を待つ時間も含みます</strong>。interactor は速く書いてください。
      </p>

      <h4 class="mt-4">
        テストケース
      </h4>
      <p>
        テストケースの出力ファイル（ans.txt）はインタラクティブ問題でも必要です。使わない場合は空のファイルにしてください。
      </p>

      <h4 class="mt-4">
        サンプル（秘密の数を当てる。入力は「n 秘密の数」、質問は 30 回まで）
      </h4>
      <pre class="sample"><code v-text="SAMPLE_INTERACTOR" /></pre>
    </template>
  </v-expansion-panel>
</template>

<style scoped lang="scss">
.sample {
  overflow-x: auto;
  padding: 8px;
  font-size: 0.85rem;
}
</style>
