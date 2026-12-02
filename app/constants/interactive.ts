// インタラクティブ問題の文言（提出フォーム・問題文・問題の管理で使う）

// 旧ジャッジの言語を選んだとき
export const INTERACTIVE_LEGACY =
  '旧ジャッジの言語ではインタラクティブ問題に提出できません。'

// interactor が無いとき（問題の管理）
export const INTERACTIVE_NO_INTERACTOR =
  'interactor が設定されていません。このままでは提出できません。'

// 問題文に出す、提出する人への注意
export const INTERACTIVE_FLUSH_NOTE =
  'この問題はインタラクティブ問題です。出力するたびに flush してください（C++ は std::endl か fflush(stdout)、Python は print(..., flush=True)）。flush しないと、提出と interactor の両方が待ち続けて TLE になります。'

// interactor のサンプル（秘密の数を当てる。in.txt は「n 秘密の数」、質問は 30 回まで）
export const SAMPLE_INTERACTOR = `#include <iostream>
#include "testlib.h"
int main(int argc, char* argv[]) {
    registerInteraction(argc, argv);
    long long n = inf.readLong(), secret = inf.readLong();
    std::cout << n << std::endl;
    int q = 0;
    while (true) {
        std::string op = ouf.readToken("[?!]", "op");
        long long x = ouf.readLong(1, n, "x");
        if (op == "!") {
            if (x != secret) quitf(_wa, "expected %lld, found %lld", secret, x);
            quitf(_ok, "%d queries", q);
        }
        if (++q > 30) {
            tout << "MofeJudge::Status(QLE)" << std::endl;
            quitf(_wa, "too many queries");
        }
        std::cout << (secret < x ? "<" : secret > x ? ">" : "=") << std::endl;
    }
}`
