# 登船隊伍後端（Cloudflare Worker）

**已部署**：<https://cgark-queue.taicqabot.workers.dev>（Vgw@taic.info 的 Cloudflare 帳號，D1 資料庫 `cgark-queue`，亞太區）。改了 `src/index.js` 或 `wrangler.toml` 之後，在這個資料夾執行 `npx wrangler deploy` 更新。

讓「手機玩 play.html → 大螢幕 index.html 出現排隊登船」可以跨裝置運作。
沒部署之前，網站只能在同一台電腦、同一個瀏覽器的兩個分頁之間示範。

只存暱稱、技能、結局標題與時間。玩家的姓名和 Email **不會**送到這裡。

## 部署（需要 Cloudflare 帳號，免費方案即可）

在這個 `worker/` 資料夾：

```bash
npx wrangler login
```

```bash
npx wrangler d1 create cgark-queue
```

把印出的 `database_id` 貼進 `wrangler.toml`，再建立資料表：

```bash
npx wrangler d1 execute cgark-queue --remote --file=schema.sql
```

```bash
npx wrangler deploy
```

部署完會得到網址，例如 `https://cgark-queue.<帳號>.workers.dev`。把它填進 `docs/config.js` 的 `queueUrl`，commit 之後大螢幕和手機就會連上。

## 設定

- `wrangler.toml` 的 `ALLOWED_ORIGINS`：只有這些網站可以送登船資料（預設是 GitHub Pages）。換正式網域時記得加上。
- 活動結束要清空名單：

```bash
npx wrangler d1 execute cgark-queue --remote --command="DELETE FROM entries"
```

## 之後可以加的

- Discord 登入與抽獎資格（下一階段）會另外加 `/auth/discord` 路由，Discord 的 client secret 與 bot token 用 `npx wrangler secret put` 存，不要寫進 repo。
- 如果擔心有人灌名單，可以加 Cloudflare Turnstile 驗證或 Rate Limiting。
