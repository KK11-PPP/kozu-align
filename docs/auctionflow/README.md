# AuctionFlow v17

自分用のトレード分析ターミナルです。発注機能はありません。

## 使い方（BTC・ETH・SOL・XRP・PAXG）
https://kk11-ppp.github.io/kozu-align/auctionflow/ を開くだけです。Chrome か Edge を推奨。Coinbase の公開データに自動で接続します。APIキーは不要。

ホーム画面に置くとき: iPhone は共有 → ホーム画面に追加、Android はメニュー → ホーム画面に追加、パソコンはアドレス欄右のインストール。

シミュレーションは右上のデータモードで切り替えます。キー操作は `?` キーで表示します。

## 旧サイトの記録を移す
ジャーナル・予定・描画は、旧サイトを開いたブラウザの中に残っています。
1. 旧サイトを開き、F12 キー → Console に次の1行を貼り付けて Enter。

   copy(JSON.stringify(Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('auctionflow.')))))

2. この版の ⚙ → バックアップ / 復元 を開き、貼り付けて「復元する」。

取引内容が含まれるため、コピーした内容は他人に渡さないでください。
保存先はブラウザと開き方（サイト / ファイル）ごとに別です。普段使う開き方を決めてから復元してください。

## 先物（NQ / ES / GC / CL）
CME データの利用許可を含む Databento の契約が別途必要です。TradingView の契約は使えません。

    python3 -m venv .venv
    source .venv/bin/activate          （Windows: .venv\Scripts\activate）
    pip install -r requirements-bridge.txt
    DATABENTO_API_KEY と AUCTIONFLOW_BRIDGE_TOKEN（16文字以上の自作の合言葉）を環境変数に設定
    python dist/databento_bridge.py

ブラウザで http://127.0.0.1:8765/ を開き、［接続］に ws://127.0.0.1:8765/feed と合言葉、限月コードを入れます。
API キーは画面には入力しません。別のサーバーで動かすときは TLS を用意して wss:// を使い、AUCTIONFLOW_ORIGIN に画面のアドレスを設定します。

公開サイトからブリッジにつなぐときは、AUCTIONFLOW_ORIGIN に https://kk11-ppp.github.io を設定します。

## v18 で増えた銘柄
先物（契約不要・Hyperliquidの無期限先物）11、現物為替10（円の4ペアはGMOコイン、ほかはKraken）。CMEの先物そのものは、従来どおりデータ契約とブリッジが必要です。
