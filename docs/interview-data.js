/* 夢想方舟：登船面試的設定
 *
 * 五位業師各代表一門 2027 新開課程。課名、簡介、業師姓名目前都是「待填」，
 * 題目、回應與結局是草稿，請依實際課程改寫。改這個檔就會直接反映在遊戲裡。
 *
 * 題目裡可以用這些替換字：
 *   {nick}  玩家暱稱
 *   {skill} 玩家選的技能（例如「燈光」）
 *   {thing} 依玩家技能換成的作品（見下方 THINGS，例如「一場戲的燈光」）
 *
 * 每個選項的 score 是加給哪幾門課的分數；面試完分數最高的課決定結局，並推薦前兩名的課。
 */

/* 依玩家選的興趣，把題目裡的 {thing} 換成對應的作品 */
window.ARK_THINGS = {
  modeling:  '一個角色模型',
  animation: '一段角色動畫',
  lighting:  '一場戲的燈光',
  vfx:       '一段爆炸特效',
  concept:   '一張概念設計圖',
  vp:        '一場虛擬製作拍攝',
  game:      '一款小遊戲'
};

window.ARK_INTERVIEW = {
  title: '登船面試',
  intro: '五位業師已經在面試間等你了。點一位業師開始，五位都面試完就能登船。',

  /* 五位業師與他們代表的課程 */
  mentors: [
    {
      id: 'A', animal: 'lion', color: '#e4572e',
      name: '獅子業師', person: '業師姓名待填',
      course: {name: '2027 新課程 A（課名待填）', blurb: '課程簡介待填。'},
      costume: 'scarf',
      greet: '我是獅子業師。我在乎的是：你的作品想說什麼？',
      question: '{nick}，如果你要做{thing}，你會先想什麼？',
      options: [
        {text: '它要說什麼故事、觀眾看完有什麼感覺', score: {A: 3}, reply: '好，先有故事，畫面才有方向。'},
        {text: '用什麼工具、流程怎麼跑最順', score: {B: 3}, reply: '務實！流程順，大家都輕鬆。'},
        {text: '先把參考資料找齊，細節要做到位', score: {C: 3}, reply: '扎實的準備是好作品的一半。'}
      ]
    },
    {
      id: 'B', animal: 'tiger', color: '#f2a541',
      name: '老虎業師', person: '業師姓名待填',
      course: {name: '2027 新課程 B（課名待填）', blurb: '課程簡介待填。'},
      costume: 'headset',
      greet: '我是老虎業師。來聊聊你遇到問題時怎麼處理。',
      question: '做{thing}做到一半卡住了，你通常怎麼辦？',
      options: [
        {text: '寫個小工具或腳本，把麻煩的步驟自動化', score: {B: 3}, reply: '懂得讓電腦幫你做事，很加分。'},
        {text: '找夥伴討論，大家一起分工', score: {E: 3}, reply: '一個人走得快，一群人走得遠。'},
        {text: '換個風格或角度，重新發想', score: {D: 3}, reply: '敢重來的人，常常做出最好的版本。'}
      ]
    },
    {
      id: 'C', animal: 'polar', color: '#5fb3e6',
      name: '北極熊業師', person: '業師姓名待填',
      course: {name: '2027 新課程 C（課名待填）', blurb: '課程簡介待填。'},
      costume: 'bowtie',
      greet: '我是北極熊業師。我想知道你對品質的要求。',
      question: '{thing}做完了，離交件還有一天，你會怎麼用這一天？',
      options: [
        {text: '一個一個細節再修過一遍', score: {C: 3}, reply: '對細節的堅持，觀眾都看得到。'},
        {text: '先交給團隊看，大家對焦後再改', score: {E: 3}, reply: '早點對焦，少走很多冤枉路。'},
        {text: '多做一版更大膽的版本給大家選', score: {D: 3}, reply: '多一個選項，就多一個驚喜。'}
      ]
    },
    {
      id: 'D', animal: 'deer', color: '#8e6cef',
      name: '鹿業師', person: '業師姓名待填',
      course: {name: '2027 新課程 D（課名待填）', blurb: '課程簡介待填。'},
      costume: 'beret',
      greet: '我是鹿業師。說說看你心裡的理想作品吧。',
      question: '如果{thing}可以完全照你的喜好做，你最想加入什麼？',
      options: [
        {text: '一種別人沒看過的視覺風格', score: {D: 3}, reply: '風格，就是你的簽名。'},
        {text: '一段讓人一直記得的情節', score: {A: 3}, reply: '能被記住的作品，都有好故事。'},
        {text: '可以即時互動的炫技效果', score: {B: 3}, reply: '互動讓作品活起來，很有未來感。'}
      ]
    },
    {
      id: 'E', animal: 'panda', color: '#2bb39a',
      name: '熊貓業師', person: '業師姓名待填',
      course: {name: '2027 新課程 E（課名待填）', blurb: '課程簡介待填。'},
      costume: 'tie',
      greet: '我是熊貓業師。業界的案子都是團隊合作，我想聽聽你的角色。',
      question: '團隊一起做{thing}，大家意見不同時，你通常是哪一種人？',
      options: [
        {text: '把進度和分工排清楚的人', score: {E: 3}, reply: '有你在，專案才不會失控。'},
        {text: '提出方向、幫大家做決定的人', score: {A: 3}, reply: '敢拍板的人，團隊很需要。'},
        {text: '默默把自己負責的品質顧好的人', score: {C: 3}, reply: '可靠，是最好的名片。'}
      ]
    }
  ],

  /* 依分數最高的課給結局（標題與內文都是草稿） */
  endings: {
    A: {title: '天生的說故事的人', text: '{nick}，你做每件作品都先想「要說什麼」。這份敘事的直覺，會讓你的{skill}作品更打動人。'},
    B: {title: '解決問題的技術派', text: '{nick}，你遇到卡關就想辦法讓流程更順。這種技術腦，會讓你在{skill}的路上越走越快。'},
    C: {title: '追求極致的工匠', text: '{nick}，你對細節有自己的堅持。把這份耐心放進{skill}，作品會越磨越亮。'},
    D: {title: '敢不一樣的創作者', text: '{nick}，你總想做出別人沒看過的東西。帶著這份勇氣學{skill}，你會找到自己的風格。'},
    E: {title: '讓團隊前進的夥伴', text: '{nick}，你懂得讓一群人一起把事情做好。在業界專案裡，這比什麼都珍貴。'}
  },

  /* 填資料頁 */
  form: {
    title: '最後一步：留下你的登船資料',
    note: '我們會用這些資料寄送 2027 新課程資訊與活動通知。',
    consent: '我同意夢想方舟（社團法人臺灣產學策進會）依活動辦法蒐集與使用以上資料。'
  }
};
