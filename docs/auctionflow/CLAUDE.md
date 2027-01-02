# Claude 用の開発引き継ぎ — AuctionFlow v17

## 目的
個人のトレーダー向けに自作のプロフェッショナル分析ターミナルを継続開発する。日本語中心。ユーザーは見やすさ・分析機能・軽快なチャート操作を最重視。TradingView/MT5 の一般的なチャート操作、Bookmap の板・流動性分析、ES のセッション分析の考え方を参考にする。参考動画の高機能な分析ワークスペースの流れは維持するが、他社ソフトの独自 UI や資産を完全複製せず、AuctionFlow 独自の構成・見た目で実装する。

## 方針（v13〜）
チャートの操作は TradingView の使い勝手を基準にし、その上に AuctionFlow の板・オーダーフロー分析を載せる。名称・ロゴ・画面素材は使わない。まずサイト、次にアプリ化。
- 公開先: GitHub `KK11-PPP/kozu-align` の `docs/auctionflow/`（GitHub Pages、main ブランチ）。https://kk11-ppp.github.io/kozu-align/auctionflow/
- 同じリポジトリの公図照合アプリ（`docs/` 直下）には触らない。更新時は `sw.js` の CACHE 名も上げる。
- ユーザーは ZIP を使わない。更新はサイトへ反映して渡す。

## 現状のルール
- 既存コードから継続する。ゼロからの再構築は避け、まず現行版を実行して挙動を把握。
- 色は黒・チャコール・白・シルバー。濃いコントラスト。買い/売りは必要な箇所のみ緑・赤。背景色、陽線/陰線、ヒゲ、軸、現在値ラインは個別に変更可能。
- パネルは隙間なく並べ、境目は1pxの線。操作部品の高さは28px。同じ情報を2か所に出さない。使う頻度の低い設定は「設定」にまとめる。
- 画面はチャート優先。大きな余白、無用なカード、重い装飾は避ける。スマホでも操作可能にする。
- データは正確さ優先。実際の配信契約のない銘柄をリアルタイムと表示しない。見せかけの約定・板・デルタを実データに混ぜない。シミュレーションと未接続状態は明確に区別。
- APIキーをクライアントに埋め込まない。実トレードの発注・自動売買ではなく、まず読み取り専用の分析ツール。
- 取引メモ、予定、チャート描画等の既存データと保存キーを壊さない。
- 読みやすいデスクトップ画面と、モバイル操作の両方をテストしてから更新する。

## 画面構成
上部に全銘柄の価格の帯。Coinbase の BTC・ETH・SOL・XRP・PAXG は契約不要、NQ・ES・GC・CL は Databento 契約が必要。
1. マーケット: 銘柄一覧（ミニチャート付き）、3D変動率、活況マップ、相場の現在地、価格サーフェス、価格推移。
2. チャート: ローソク足 / フットプリント、板DOM＋約定履歴、描画、指標、検出、前日水準、日別分布、重要水準の登録、補助チャート最大3枚、ワークスペース保存、価格アラート。
3. 流動性: 板の2D / 3D。60秒以下の窓は0.25秒間隔、それ以上は1秒間隔の記録。大きい板の発光。
4. オーダーフロー: 3D / 価格ラダー / 板の攻防（壁＝指値、弾＝成行）、累積板、約定速報、売買の勢力。
5. AMT: TPOプロファイル（最大3日）、市場背景、3D変動性、出来高プロファイル。
6. カレンダー: 月 / 一覧、重要度・通貨の絞り込み、予想・結果・前回、次の重要指標まで、まとめて取り込み。自動配信は未接続。
7. ジャーナル: 成長 / 損益カレンダー / 振り返り。手法・ミス・評価・R倍率・取引の再生、CSV取り込みと書き出し、例の表示。

参考動画の製品（FlowStateEGO）は考え方だけを参考にしている。名称、惑星の画面、戦車の画面、下部ドック等の固有デザインは使わない。

## ファイルと読み込み順（ビルドなし）
config.js → app.js → motion.js → live.js → shapes.js → shapes2.js → terminal.js → space.js → heat.js → markets.js → desk.js → journal.js → lab.js → pro.js → studies.js → tv.js → entry.js → label.js → research.js → cosmos.js
CSS: style → terminal → workspace → obsidian → desk → pro → v12 → tv → clean（後のものが優先。修正は clean.css に書く）
- config.js: 起動モード。
- app.js: 状態、集計、表示範囲、チャート描画、CSV。`drawChart` `drawAll` `render` `setView` などは後続ファイルが関数を包んで拡張する。
- live.js: Coinbase / ブリッジ接続、差分集計、板の記録、自動再接続、履歴の補充。
- terminal.js: DOM、描画、指標、配色、AMT、オーダーフロー、ESセッション。
- heat.js: 流動性マップ。時間・価格の移動と拡大、濃淡の境目、大口指値の追跡、吸収の推定、価格別の列（板・増減・約定・デルタ）。設定は `AF_HEAT.H`。Bookmap は機能の考え方だけを参考にし、名称・画面素材は使わない。
- markets.js: 全銘柄の価格配信、価格の帯、マーケットの追加表示。
- desk.js: マーケット画面の土台。
- journal.js: カレンダーとジャーナル。
- lab.js: 補助チャート、ワークスペース、重要水準、日別分布、売買の色、板の攻防。
- pro.js: TPO、検出イベント、アラート、バックアップ、キー操作、起動。
- shapes.js: 描画の図形（レイ、チャネル、計測、ロング/ショート、ブラシ等）。
- shapes2.js: 追加の描画（情報ライン、回帰トレンド、ピッチフォーク、フィボ各種、ギャン、パターン、エリオット、アンカーVWAP、期間の出来高分布、吹き出し等）。`make(名前, 点数, build)` が線分を返し、描画と当たり判定で共用する。メニューの並びは tv.js の `groups`、アイコンは `I`。
- motion.js: なめらかな動き。慣性スクロール、段階的な拡大、価格軸と現在値の線の追従。位置だけを動かし、表示する数値は必ず実際の値。OSの「視差効果を減らす」で無効になる（自動テストはこの設定で動かす）。
- space.js: 3D共通（`AF_SPACE.cam` / `fit`＝全体が枠内に収まる倍率、色、なめらか補間）。流動性の3D（heat.js の `surface`）とマーケットの3D変動率（markets.js の `volSurface`）が使う。
- cosmos.js / space.css: 「天体図」。中心＝現在値、半径＝現在値からの乖離率（平方根目盛）、岩＝大口指値、光＝受信した約定。天体の並びは `levels()`。
- research.js / research.css: 「リサーチ」画面。`AF_RESEARCH` に計算（ルール6種の検証、前半70%・後半30%、81通りの数値比較、引き直し、EWMA変動率、分散比、注文コスト）、後半に画面。シグナルは足の確定で判断し次の足の始値で約定。損切りと利確が同じ足なら損切り扱い。足は Coinbase REST から300本ずつ取得し、未確定足は除く。
- label.js: 描画に載せる文字と数字。`d.text` と `d.tag={h,v,s,c,n}`。
- entry.js: 描画の数字入力（配置中・選択中）と設定画面の価格・日時・線種。
- studies.js: `AF_STUDIES`。指標17種の計算。未来の足を参照しない。追加はここに1件足すだけ。
- tv.js: 上部バー、描画ツール、右クリック、銘柄検索・比較、時間足の数字入力、期間ボタン、指標管理と下段、リプレイ、画像保存、キー操作。
- manifest.webmanifest / sw.js / icon-*.png: ホーム画面への追加用。sw.js は通信優先で、相場データは保存しない。
- databento_bridge.py: 先物データの読み取り専用ブリッジ兼ローカル配信。

## 集計の決まり（変えるときは必ず検証）
- `aggregateLive()` は新着約定だけを足す。`LIVE.rebuild` が真のときだけ全再集計。差分の結果は全再集計と一致しなければならない。
- 約定は15万件で古い3万件を間引く。消えた区間は公式ローソク足が埋め、CVDは `cvdBase` で連続させる。VWAP・出来高などの「期間」値は残っている約定の範囲。
- 過去のローソク足は `historical: true`。価格と出来高だけを持ち、デルタは表示しない。
- 表示位置 `state.offset` と `state.zoom` は小数。足のX座標は必ず `chartInfo.x(i)` / `geometry().X(i)` を使う。
- バリューエリアは標準の2段比較。インバランスは斜め比較が標準（設定で同価格比較に変更可）。
- 銘柄の追加は app.js の `symbols` に。`product` があれば Coinbase、`live` は実際の刻み幅。判定は `isCoin()` / `liveCoin()` を使う。
- 売買の色は `C.green` / `C.red`。値を保持する部品は `AF_COLORS` に更新関数を登録する。
- TPO: Coinbase銘柄は15分足の高安から30分区切り・UTC日。ほかは受信約定から、NY18時区切りの取引日。
- 検出イベントは確定足だけ。条件は画面の「判定条件」と `detect()` を必ず一致させる。
- Coinbaseの `side` はメーカー側なので反転する。`trade_id` の連番で欠損を数える。
- 板スナップショットは {t,last,bb,ba,step,k:Int32Array,q:Float32Array}。q は買い指値が正、売り指値が負。1秒間隔の `history` は最大3,600枚、0.25秒間隔の `fast` は約2分。
- リプレイ中は `plotRows()` が以降の足を隠す。チャートの部品は `state.rows` ではなく `plotRows()` を使う。
- 目盛（通常・対数・％）は `chartInfo.y(v)` / `chartInfo.P(y)` で変換する。
- 接続は開始から8秒応答がなければ、受信が20秒途絶えれば切って自動再接続する。
- 「吸収」は、最良気配が同じ価格帯にいた間の約定が表示数量の最大の2倍以上で、その後に抜けなかった場所。L2データからの推定なので、必ず推定と表示する。
- 描画の点の追加は `AF.place()` を通す（クリックと数字入力で共通）。
- 他社サービス（Artery、FlowStateEGO など）は機能の考え方だけ参考にし、名称・ロゴ・画面は写さない。
- `confirm` / `alert` は使わない。`askConfirm()` と `notice()` を使う。

## 保存キー（壊さない）
既存: events.v1 / journal.v1 / drawing.v1.* / fibLevels / indicators / chartColors / obsidian.v1 / axisWidth / timeAxisHeight / sidebarWidth / deskSide.v1 / lower
追加: settings.v1 / overlays.v1 / alerts.v1 / domStep.v1 / heat.v1 / levels.v1 / split.v1 / workspaces.v1 / daily.v1 / pair.v1 / marketMode.v1 / lastCoin.v1 / calView.v1 / daynotes.v1 / journalOptions.v1 / tv.v1 / studies.v1 / heat.v2 / heatView.v1 / research.v1（すべて `auctionflow.` で始まる）

## 検証の状況
- 自動テスト: 既存機能64項目＋v12の33項目＋v13の52項目＋v14の41項目＋v15の21項目＋v16の24項目＋v17の28項目（5銘柄の受信、ワークスペース、水準、カレンダー・取引の取り込み、差分集計、欠損、再接続、間引き、時間足、板のまとめ幅、描画、軸、CSV、ジャーナル、バックアップ、ピンチ操作ほか）を Chrome で確認。Coinbase は同じ形式の模擬サーバーを使用。SMA・BB・EMA・MACD・RSI・ATR・一目・ストキャスと、リサーチの検証（6ルール×4条件）は別実装（Python）と一致。
- ブリッジ: databento 0.94.0 の実際のレコード型で変換を確認。ブラウザとの受信・再接続は模擬ブリッジで確認。
- 公開サイトで実際の Coinbase への接続・約定・板・価格の帯を確認（2026-12-28、短時間）。
- 未検証: 実際の Coinbase 接続での長時間運用、契約済み Databento での実データ、スマホ実機、Safari / Firefox。

## 残タスク
1. 実データでの長時間運用と、TradingView 等との足の突き合わせ（取引所・限月・セッションを揃える）。
2. 先物契約後: 限月コード、セッション境界、aggressor side、欠損の確認。
3. 経済カレンダーの正規データ接続、口座連携、端末間同期。
4. 現在のサイトはURLを知る人なら誰でも開ける（記録は各自のブラウザ内のみ）。本人限定にするなら別の公開先が必要。
5. アプリ化（まずホーム画面追加、次に必要ならストア用の包み込み）。

ユーザーへの説明は日本語で、未実装や未検証を明示する。指示なしに取引や契約を行わない。

## v18（2027-01-01）先物と現物為替
- `feeds.js`: Coinbase以外の公開データ。`SRC`/`srcOf(k)`/`symLabel(k)`/`inCat(k)`/`quoteOnly()`、`FEEDS.connect|candles|load|lists|wire`。銘柄は `app.js` の `symbols` に `src`（hl/kr/gmo）`cat`（fut/fx）`label` を付けて追加する。`index.html` の `#symbol` にも足すこと。
- Hyperliquid（無期限先物・dex名は `xyz:`）: `l2Book` の `fast:true` は5段・約0.5秒、通常は20段だが間隔が長いので、RESTで20段と粗い20段（`nSigFigs:4`）を交互に1秒ごと取得。流動性マップの記録は粗い板（`LIVE.wide`）だけを使い、刻みを混ぜない。約定は接続後だけ（過去分のAPIなし）。50秒以内に `ping` が必要。
- Kraken（現物為替）: RESTは1秒1回程度なので順番待ち（`kraken()`）。足は各720本まで。約定IDは連番なので欠損数を数えられる。円ペアは取引がほぼ無く使わない。
- GMOコイン（円ペア）: WebSocketのレートだけ。REST（過去の足）はCORSで読めない。受信した1分足を `auctionflow.quotes.v1.*` に最大3000本保存。出来高＝レートが動いた回数、買い・売り・板は「—」。`status` が OPEN 以外は時間外。
- 為替の1日の区切りはNY17時、それ以外の公開銘柄はUTC。
- 検査: `tools/test18.js`（40件）。

## v19（2027-01-01）銘柄追加後の劣化を修正
- 「全表示」の一覧は右パネルの32%まで（中でスクロール）。板・AMT・約定・タブを押し出さないこと。`test18.js` で検査。
- 価格の帯は表示中の銘柄と同じ分類だけ。受信は画面に出ている分類だけ（`FEEDS.wire` = `tune`、1秒ごとに判定）。一覧用の5分足も一覧を開いた時だけ取得。
- 保存済みの足が30本未満のレートのみ銘柄では起動せず、BTCで始める。マーケット一覧はその場で書き換える（作り直すと押下が失われる）。

## v20（2027-01-01）描画ツールを全部見えるように
- ツール列の一番上「全54」で全種類を1枚に表示（名前検索つき、`.tv-all`）。矢印は常に表示、長押し・右クリックでも仲間が開く。選んだ代表は `auctionflow.tv.v1` の `chosen` に保存。
- 図を増やすときは `tv.js` の `groups` に足せば一覧・種類数にも自動で出る。検査は `tools/test20.js`（全種類をBTC・GOLD・EURUSDで描画）。

## v21（2027-01-01）配色を鮮やかに
- 初期色: 買い `#00d492` / 売り `#ff4a5f`、アクセント青 `--accent`。ローソク足の初期配色は `presets.vivid`。旧初期値（obsidian）のままの人だけ一度だけ自動移行（`auctionflow.vivid.v1`）、自分で変えた色は残す。旧配色は設定の「ブラック / 銀」「淡いグリーン / レッド」。
- 文字は背景との差 4.5:1 以上（`tools/test21.js` で検査）。

## 紹介サイト (site/)
- `site/index.html` `site.css` `scene.js`(WebGL2の立体) `site.js`(スクロール、料金設定 `SITE`)。URLは `…/auctionflow/site/`。販売開始まで `noindex`。
- 黒・銀・白い光だけ。色は使わない(ユーザー指定)。参考サイトのロゴ、文章、画面は写さない。
- 文字を変えたら `python3 fonts.py <Zen Kaku Gothic New の ttf フォルダ>` で書体を作り直す。
- `index.html#hq` は画質の自動調整を止める(撮影用)。
- 購入は未実装。`SITE.checkout` が空の間は「準備中」と表示する。データ提供元の許諾が取れるまで販売しない。
- 英語版は `site/en/index.html`。文章を変えるときは日本語版と両方直す。スクリプトと見た目は共通。
- 用語は日本語版でも英語で書く(ユーザー指定)：Execution, Trading, Liquidity, Volume, Gravity, Buying Pressure, Selling Pressure, Supply & Demand, Order Flow, Imbalance, Absorption, Market Structure, Price Discovery。
- 料金は「Coming Soon」。
- 日本語版の見出しは明朝 Shippori Mincho B1 ExtraBold(`fonts/mincho-800.woff2`、英字は含めず Zen の太字に切り替わる)。本文は Zen。
- 右上のメニュー、言語切替、ボタンは日本語版でも英語(Inside a candle / Screens / Tools / Pricing / FAQ / JP EN / See pricing)。

## v28（2027-01-02）大規模改造（Artery・FlowLensの考え方を参考に、独自の画面で実装）
- `types.js` チャートの種類の定義(`AF_KIT.T`)、価格だけで作る足、出来高分布。`board.js/.css` 画面分割(1〜12枚、`AF_BOARD.L`)、各パネルの描画、十字線の同期、状況まとめ(`brief`)。0番が従来の主チャート。以前の lab.js の補助チャートは廃止し `AF_BOARD.legacy()` で引き継ぐ。
- `flowkit.js` 主チャートのオーダーフロー指標と、検索つき指標パネル。`look.js/.css` 色選び、見た目の引き出し、昼/夜。昼は `html.day` の色反転で実現し、dialog は別に反転する。
- `lang.js` + `lang-en.js` 表示言語。元の文は日本語のまま、画面に出る直前に置き換える。文を足したら `lang/extra.json` に訳を追加し `build.py` を実行(中のパスは環境に合わせる)。訳もれは `AF_LANG.missing`。
- 主チャート以外の銘柄は足だけ(約定と板は主チャートの銘柄のみ受信)。推定のものは画面に「推定」と書く。未実装: ガンマ水準(オプションのデータがない)、発注。
- 保存キー追加: `auctionflow.board.v1` `auctionflow.flow.v1` `auctionflow.look.v1` `auctionflow.colors.v1` `auctionflow.lang`

## v29（2027-01-02）デモ口座の注文
- `trade.js/.css`（`AF_TRADE`）。保存キー `auctionflow.paper.v1`。口座は live（実際の相場）と demo（架空の相場）で別。CSVとリプレイ中は注文不可。`engine` は画面に依存しない計算で test29.js が手計算と照合。
- 約定: 成行は受信した板を上から消費、指値は並び順のあと、損切りは到達後に板の価格、利確は価格が抜けたとき。サイトを閉じている間は動かない。
- リアル口座は未接続。接続先が決まったら `AF_TRADE.connect({place(order)})` に手元の中継プログラム経由でつなぐ。APIキーはサイトに入れない、保存しない、リポジトリに置かない。実注文は必ず確認を出す。
- オプション（ガンマ）: 契約後に中継プログラム経由で足す予定。

## v30（2027-01-02）紹介サイトの更新
- 新しい見せ場 `#layouts`（スクロールで1枚が3、6、12枚に割れる。`site.js` の `wall()`）。画面写真は日本語版と英語版を別に持つ（`site/img/ja` `site/img/en`）。機能の数(28種類、37通り、40種類以上)を変えたら両ページの文も直す。文を変えたらフォントを作り直す（`fonts.py`）。

## v31（2027-01-02）上の操作列の幅
- 幅1280〜1440で右端のボタンが隠れる不具合を修正。`board.js` が `.tv-top` に `data-fit`（m / s）を付け、`board.css` が取り消し・やり直し、1時間、比較、種類の名前を順にたたむ。ボタンを足したら日本語・英語の両方で、Footprint表示のときも横あふれ0を確かめる。

## v32（2027-01-02）ガンマ・銘柄カタログ・指標の予測・先行登録
- `catalog.js`（`AF_CATALOG`、app.js の直後）。Coinbase / Hyperliquid（本体と `xyz`）/ Kraken / GMO の一覧を検索時に取得し24時間保存。追加した銘柄は `auctionflow.mysymbols.v1`（最大30）に入り、読み込み時に `symbols` へ差し込む（`added: true`）。追加・削除は再読み込みで反映。分類 `stk`＝株価連動の無期限先物。
- `gamma.js`（`AF_GAMMA`）。Black-76、金利0。BTC・ETHは Deribit の公開建玉（REST、だめなら WebSocket）、ほかは取り込んだCSV（`auctionflow.chains.v1`）か架空。誰がどちらを持つかは非公開なので、コール＋・プット−の仮定。必ず「推定」と書く。計算は Deribit の ticker の greeks と一致を確認済み（test30）。有料のオプションデータを足すときは `feed()` に種類を1つ足す。
- `macro.js`（`AF_MACRO`、カレンダー画面の中）。BLS公開API v1（鍵なし、1日の回数制限あり、直近3年）＋ DBnomics（古い年）。全月を「その月より前の数字だけ」で予測し直して誤差を出す。古い写しと新しい写しを1つの変化の中で混ぜない。発表日は持っていない。
- `plus.css` は上の3つの見た目。チャートの線は指標「Gamma Levels」（flowkit の `gamma`）。
- 紹介サイト: `site.js` の `SITE.register`（先行登録フォームのURL）と `SITE.community`。空の間は「準備中」。個人情報はサイト自身では受け取らない。
- 無料体験は会員の仕組み（サーバー）ができるまで未実装。サイトには「予定」と書いてある。
- 検査: `tools/test30.js`（28件）。
