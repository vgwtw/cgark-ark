/* 夢想方舟：登船隊伍的傳送
 *
 * 遊戲頁（play.html）玩完呼叫 ArkQueue.send({nick, skill, title})；
 * 方舟廣播頁（index.html）用 ArkQueue.subscribe(cb) 接收新的登船者。
 *
 * 大螢幕只會收到暱稱、技能與結局標題。姓名和 Email 用 ArkQueue.sendContact 另外送，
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

  async function send(entry){
    const e = clean(entry);
    const l = readLocal(); l.push(e); writeLocal(l);
    if(bc) try{ bc.postMessage(e); }catch(er){}
    if(remote){
      const r = await fetch(remote + '/entries', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(e)});
      if(!r.ok) throw new Error('queue ' + r.status);
    }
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
    let total = 0, since = 0;
    const deliver = (raw, backlog) => {
      const e = clean(raw); if(seen.has(e.id)) return;
      seen.add(e.id); total += 1; since = Math.max(since, e.at);
      try{ cb(e, {backlog:!!backlog}); }catch(er){ console.warn(er); }
    };
    if(remote){
      const poll = async first => {
        try{
          const r = await fetch(remote + '/entries?' + (first ? 'limit=' + backlogN : 'since=' + since), {cache:'no-store'});
          if(r.ok){
            const d = await r.json();
            if(first && d.total != null) total = Math.max(0, d.total - (d.entries || []).length);
            (d.entries || []).forEach(e => deliver(e, first));
          }
        }catch(er){}
        setTimeout(() => poll(false), Math.max(1500, CFG.pollMs || 4000));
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
