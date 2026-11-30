/* 夢想方舟：網站設定
 *
 * queueUrl  登船隊伍的後端網址（Cloudflare Worker，程式在 repo 的 worker/ 資料夾）。
 *           空白時只能「同一台電腦、同一個瀏覽器」示範：一個分頁開 play.html 玩，
 *           另一個分頁開 index.html 看登船。填了網址才能讓手機玩、大螢幕顯示。
 *           例如：'https://cgark-queue.你的帳號.workers.dev'
 * playUrl   大螢幕 QR 碼要開的遊戲網址。空白時自動用同一個網站的 play.html。
 * pollMs    大螢幕每隔幾毫秒向後端詢問一次有沒有新的登船者。
 * blockedWords  暱稱裡出現這些字，會在大螢幕上改顯示成「新船員」。
 */
window.ARK_CONFIG = {
  queueUrl: 'https://cgark-queue.taicqabot.workers.dev',
  playUrl: '',
  pollMs: 4000,
  blockedWords: []
};
