# 夢想方舟 CG ARK

社團法人臺灣產學策進會（TAIC）夢想方舟數位人才培育基地的 3D 互動介紹頁。

方舟停在高雄港旅運中心：玩家選一隻代表技能的動物，完成面試後登船。船上每間艙房可以點開看介紹，船員（產策成員）、業師和成對的動物都可以點，會說一句話。

## 兩個頁面

| 頁面 | 給誰用 | 網址 |
|---|---|---|
| 方舟廣播頁 | 活動現場大螢幕 | <https://vgwtw.github.io/cgark-ark/?screen>（不加 `?screen` 是一般網頁版） |
| 登船面試 | 玩家手機（掃大螢幕上的 QR 碼） | <https://vgwtw.github.io/cgark-ark/play.html> |

**大螢幕出現不雅暱稱時**：在大螢幕那台電腦的鍵盤按 `H`，所有暱稱立刻改成「新船員」，之後登船的人也一樣，重新整理也不會跑回來；再按一次 `H` 恢復。隱藏時右下角有一個小黃點。

- 玩家在手機上玩完面試，暱稱和選的動物會送到廣播頁：牠會在旅運中心的碼頭排隊，一隻一隻走上舷梯登船，底下的跑馬燈顯示最新登船名單和總人數。
- 有人排隊時，鏡頭一直對著碼頭的隊伍；沒人排隊時，鏡頭每 10～16 秒換一個畫面，輪流聚焦艙房的小事件（彩帶、燈光、大副廣播）、方舟全景、高雄港和夜空煙火。有人拖曳畫面時會暫停自動運鏡 40 秒。
- 只有暱稱、動物和結局標題會送到大螢幕；姓名、Email、學校、科系和 Discord 帳號另外存進後端的聯絡名單，不會出現在大螢幕，也沒有網址可以讀取（匯出方式見 [`worker/README.md`](worker/README.md)）。
- **背景音樂與音效**：兩頁都有，全部在 [`docs/audio.js`](docs/audio.js) 用 Web Audio 即時合成（不需要音檔）。背景音樂是輪播的歌單：每首約 1 分半，有前奏、主歌、副歌、無鼓間奏和升八度段落，播完隨機換下一首（不會連續同一首）。廣播頁 5 首（海風、甲板派對、海鷗搖擺、港邊市集、夕陽航線，一輪約 7 分半）加海浪聲；遊戲頁 3 首（準備面試、搶答時間、聚光燈，一輪約 4 分半）。音效：大螢幕有新船員提示音、登船汽笛、彩帶、快門和煙火；遊戲頁有對話、點選、結果與登船慶祝。右下角（大螢幕在上方中間）有聲音開關，設定會記在瀏覽器。
  - 瀏覽器規定要先點一下畫面才能出聲，所以大螢幕開好後請工作人員點一下「點一下開啟聲音」。若用 Chrome 全螢幕播放，也可以加上 `--autoplay-policy=no-user-gesture-required` 參數啟動，就不用點。
  - iPhone 開著靜音模式時，網頁也會沒有聲音。
- **跨裝置後端**：[`worker/`](worker/README.md) 的 Cloudflare Worker 已部署在 <https://cgark-queue.taicqabot.workers.dev>（組織的 Cloudflare 帳號），網址寫在 [`docs/config.js`](docs/config.js) 的 `queueUrl`。把 `queueUrl` 清空就會退回「同一個瀏覽器兩個分頁」的示範模式。

## 怎麼改船員、業師和台詞

- 直接在 GitHub 網頁上編輯 [`docs/roster.js`](docs/roster.js) 並 commit，網站約一分鐘後自動更新。檔案裡有每個欄位的說明。
- 或在網址最後加上 `?edit`（例如 <https://vgwtw.github.io/cgark-ark/?edit>），在頁面上點船員、業師或大副換造型和台詞，改好按「複製全部設定」，把內容貼進 `docs/roster.js`。

目前名單上的姓名與台詞都是「待填」的暫定內容。

## 登船面試（2027 新課程）

在 `play.html`：開場輸入暱稱、選興趣動物 → 進面試間挑一位業師聊（鯊魚、樹懶、猴子、龍各 3–4 題；Pippin 是有分支的對話，中間穿插數星星影片；每位約 2–3 分鐘）→ 聊完兩位就會出現「結束面試，填資料抽獎」按鈕，也可以繼續聊其他位 → 看面試結果 → 填姓名、Email、學校、科系與 Discord 帳號 → 播放慶祝動畫，按「加入 Discord」加入伺服器，你的動物同時出現在大螢幕的登船隊伍裡。完成畫面的「逛逛方舟的課程艙房」會開 `index.html?cabins#艙房代號`：`?cabins` 是給手機看艙房用的，新玩家登船或放著不動時不會自動關掉艙房（大螢幕不要加）。

- 對話、題目、選項、評語、解析都在 [`docs/interview-data.js`](docs/interview-data.js)，檔案開頭有每個欄位的說明，可以直接在 GitHub 上改。內容來自 PM 整理的「業師NPC對話」。
- 題型：一般單選、複選（`multi`）、答錯要再答一次（`correct`）。較長的解析與案例放在 `more`。
- 結局：跟鯊魚業師聊過的人依他的四題得到四種類型之一；沒聊鯊魚的人是一般結果。
- `minMentors` 是至少要聊幾位才能填資料抽獎；`joinUrl` 填入 Discord 邀請連結後，玩家填完資料才會看到「加入 Discord」按鈕。網站不會檢查玩家有沒有真的加入，抽獎時由主辦核對。
- 對話時點畫面任何地方（左鍵、右鍵、手機點一下、空白鍵）就跳下一句，沒有「繼續」類按鈕；`more` 會接在回應後面自動講完。
- **Pippin** 的對話有分支，寫在 `story`（欄位說明在檔案開頭）。四支數星星影片和對話裡的小圖在 `docs/pippin/`，由 `python3 tools/make_pippin_media.py <03-art 資料夾>` 從業師交接包的圖素產生。
- 玩家動物的毛色在 `index.html` 的 `COATS`，改完要跑 `python3 tools/make_pet_icons.py` 更新小圖。業師名條用 `role` 裡的 `|` 標出可換行的地方。面試場景是碼頭的斜俯視畫面（`buildDock`，鏡頭角度在 `VIEW`）。五位業師都是 `index.html` 裡用程式做的模型（`HOMEMADE`，臉部表情在 `FACES`）；玩家選的動物是 Kenney 模型。
- 填寫的姓名、Email、學校、科系和 Discord 帳號會存進聯絡名單，送不出去時會請玩家再按一次；自動核對 Discord 會員的登入功能還沒做。這個 repo 是公開的，填入的姓名和台詞也會公開。

## 資料夾

| 路徑 | 內容 |
|---|---|
| `index.html` | 頁面原始檔（Claude 網頁版用的格式，沒有 `<head>`） |
| `docs/` | GitHub Pages 發布的網站 |
| `docs/index.html`、`docs/play.html` | 由 `tools/export_site.py` 從根目錄的 `index.html` 產生，**不要直接改**（兩頁是同一份程式，play.html 只開面試） |
| `docs/config.js` | 後端網址、QR 碼網址、暱稱過濾字（可以直接改） |
| `docs/queue.js` | 遊戲頁和廣播頁之間傳送登船者的程式 |
| `docs/sfx/` | 錄製的煙火與拉炮音效（CC0） |
| `docs/audio.js` | 背景音樂與音效（Web Audio 合成）。歌曲寫在 `TRACKS`，旋律用簡譜數字（1–7）每小節 16 格，可以直接改或新增歌曲，再加進 `PLAYLISTS` |
| `worker/` | 跨裝置登船隊伍的 Cloudflare Worker（已部署） |
| `docs/cabins.js` | 七間課程艙房的門牌、大標、介紹與「參與課程可以得到」（可以直接改） |
| `docs/roster.js` | 船員、業師、大副與動物對應技能的設定（可以直接改） |
| `docs/harbor-data.js` | 高雄港岸線（由 `tools/osm/` 產生） |
| `docs/harbor-buildings.js` | 港邊建築外框與高度（由 `tools/osm/` 產生） |
| `docs/models/` | 打包好的 Kenney 模型、貼圖、動物圖示與授權檔 |
| `assets-src/models/` | 原始 `.glb` 模型（由 `tools/build_models_bundle.py` 打包） |
| `tools/` | 輸出網頁、打包模型、轉換 OpenStreetMap 資料的程式 |

## 修改流程

在 repo 根目錄：

```bash
python3 tools/export_site.py
```

改了根目錄的 `index.html` 之後執行，更新 `docs/index.html` 和 `docs/play.html`。

```bash
python3 tools/build_models_bundle.py
```

新增或替換 `assets-src/models/` 的模型之後執行。

港口岸線與建築的重新產生方式見 [`tools/osm/README.md`](tools/osm/README.md)。

本機預覽：

```bash
python3 -m http.server 8000 --directory docs
```

再開 <http://localhost:8000>。直接雙擊 html 檔會因為瀏覽器安全限制載不到模型。

## 資料來源與授權

- 頁面文字整理自 [CG ARK 官方頁面](https://taic.cargo.site/cg-ark)；2023 年合作課程資訊來自[蕃薯藤新聞](https://n.yam.com/Article/20230428305095)
- 岸線與建築資料 © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors，依 [ODbL](https://opendatacommons.org/licenses/odbl/) 授權；`docs/harbor-data.js`、`docs/harbor-buildings.js` 與 `tools/osm/` 裡的資料為其衍生資料，同樣以 ODbL 提供
- 3D 模型：[Kenney](https://kenney.nl)（Pirate Kit、Furniture Kit、Mini Characters、Cube Pets），CC0，授權檔見 `docs/models/LICENSE-*.txt`
- 3D 引擎：[three.js](https://threejs.org) r147（MIT），由 CDN 載入
- 煙火與拉炮音效：[25 CC0 bang / firework SFX](https://opengameart.org/node/92774)（rubberduck，CC0），轉成 AAC 放在 `docs/sfx/`，說明見 `docs/sfx/LICENSE-sfx.txt`；其餘音樂與音效由 `docs/audio.js` 即時合成
- QR 碼：[qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4（MIT），由 CDN 載入
- 地標造型參考建築師說明與 Wikimedia Commons、旅遊報導照片，為簡化示意，非實際比例模型
