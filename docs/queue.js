/* 夢想方舟：登船隊伍的傳送
 *
 * 遊戲頁（play.html）玩完呼叫 ArkQueue.send({nick, skill, title})；
 * 方舟廣播頁（index.html）用 ArkQueue.subscribe(cb) 接收新的登船者。
 *
 * 大螢幕只會收到暱稱、技能與結局標題。姓名、Email、學校、科系和 Discord 帳號用 ArkQueue.sendContact 另外送，
 * 存在後端的聯絡名單，不會經過大螢幕，也不留在手機裡。
 * - 同一個瀏覽器：BroadcastChannel + localStorage（不需要後端，適合示範）
 * - 跨裝置：config.js 填了 queueUrl 時，送到 Cloudflare Worker，廣播頁定時去問
 */
(function(){
  const CFG = window.ARK_CONFIG || {};
  const KEY = 'cgark-queue', MAX = 300;
  const remote = String(CFG.queueUrl || '').replace(/\/+$/, '');
  // compare letters and digits only, so spaces, symbols, full-width forms and capitals don't get around the list
  const plain = t => String(t).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const words = (CFG.blockedWords || []).map(w => ({exact:String(w)[0] === '=', w:plain(w)})).filter(b => b.w);
  const isBlocked = n => { const t = plain(n); return words.some(b => b.exact ? t === b.w : t.includes(b.w)); };
  let bc = null;
  try{ bc = new BroadcastChannel(KEY); }catch(e){}

  function cleanNick(n){
    n = String(n || '').replace(/[\u0000-\u001f\u007f<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12);
    if(!n || isBlocked(n)) return '新船員';
    return n;
  }
  function clean(e){
    return {
      id: String(e.id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 8))).slice(0, 32),
      nick: cleanNick(e.nick),
      skill: String(e.skill || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 20),
      title: String(e.title || '').replace(/[<>&"]/g, '').slice(0, 40),
      at: +e.at || Date.now()
    };
  }
  function readLocal(){ try{ const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : []; }catch(e){ return []; } }
  function writeLocal(l){ try{ localStorage.setItem(KEY, JSON.stringify(l.slice(-MAX))); }catch(e){} }

  // weak venue wifi: try again a few times. The id stays the same, so the backend never stores anyone twice
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function post(e){
    for(let i = 0; ; i++){
      const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
      let err;
      try{
        const r = await fetch(remote + '/entries', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(e), signal:stop.signal});
        if(r.ok) return;
        err = new Error('queue ' + r.status); err.final = r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429;
      }catch(er){ err = er; }
      finally{ clearTimeout(t); }
      if(err.final || i >= 4) throw err;
      await wait(1000 * 2 ** i);
    }
  }

  async function send(entry){
    const e = clean(entry);
    const l = readLocal(); l.push(e); writeLocal(l);
    if(bc) try{ bc.postMessage(e); }catch(er){}
    if(remote) await post(e);
    return e;
  }

  // 聯絡名單：失敗會丟出錯誤，讓表單請玩家再按一次。沒有後端時（示範）直接略過
  async function sendContact(contact){
    if(!remote) return false;
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000);
    try{
      const r = await fetch(remote + '/contacts', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(contact), signal:stop.signal});
      if(!r.ok) throw new Error('contact ' + r.status);
      return true;
    }finally{ clearTimeout(t); }
  }

  /* cb(entry, {backlog}) ；backlog=true 是開頁前就已經登船的人（直接放上船，不排隊）。
     回傳 {total()}：目前收過的人數（含 backlog）。 */
  function subscribe(cb, opt = {}){
    const seen = new Set(), backlogN = opt.backlog == null ? 12 : opt.backlog;
    let total = 0, since = 0, floor = 1, page = 0;
    // two phones can finish at the same moment and be stored out of order, so ask again for the last 10 seconds
    // (seen drops the repeats). A full page (50) means more are waiting: read on from its last one.
    const from = () => page || Math.max(floor, since - 10000);
    const deliver = (raw, backlog) => {
      const e = clean(raw); if(seen.has(e.id)) return;
      seen.add(e.id); total += 1; since = Math.max(since, e.at);
      try{ cb(e, {backlog:!!backlog}); }catch(er){ console.warn(er); }
    };
    if(remote){
      const poll = async first => {
        try{
          const r = await fetch(remote + '/entries?' + (first ? 'limit=' + backlogN : 'since=' + from()), {cache:'no-store'});
          if(r.ok){
            const d = await r.json();
            const list = d.entries || [], backlog = first;
            if(first){
              if(d.total != null) total = Math.max(0, d.total - list.length);
              if(list.length) floor = Math.max(1, list[0].at - 1);   // anyone older is already in the total
              first = false;
            } else page = list.length >= 50 ? list[list.length - 1].at - 1 : 0;
            list.forEach(e => deliver(e, backlog));
          }
        }catch(er){}
        setTimeout(() => poll(first), Math.max(1500, CFG.pollMs || 4000));
      };
      poll(true);
    } else {
      const l = readLocal();
      total = Math.max(0, l.length - backlogN);
      l.slice(-backlogN).forEach(e => deliver(e, true));
    }
    if(bc) bc.onmessage = ev => deliver(ev.data, false);
    addEventListener('storage', ev => { if(ev.key === KEY) readLocal().slice(-20).forEach(e => deliver(e, false)); });
    return {total: () => total};
  }

  function clearLocal(){ try{ localStorage.removeItem(KEY); }catch(e){} }

  window.ArkQueue = {send, sendContact, subscribe, clearLocal, remote: !!remote};
})();
