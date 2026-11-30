/* 夢想方舟：登船隊伍後端
 *   POST /entries            遊戲頁送出 {id, nick, skill, title}
 *   GET  /entries?limit=12   廣播頁開啟時取最近 N 筆（含總人數）
 *   GET  /entries?since=ms   廣播頁定時取某時間之後的新登船者
 */
const SKILLS = new Set(['modeling', 'animation', 'lighting', 'vfx', 'concept', 'vp', 'game']);

function cors(req, env){
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const origin = req.headers.get('origin') || '';
  const ok = !allowed.length || allowed.includes(origin);
  return {ok, headers: {
    'access-control-allow-origin': ok && origin ? origin : (allowed[0] || '*'),
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
    'vary': 'origin'
  }};
}
const json = (data, status, headers) => new Response(JSON.stringify(data), {status, headers: {...headers, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'}});
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

export default {
  async fetch(req, env){
    const url = new URL(req.url), c = cors(req, env);
    if(req.method === 'OPTIONS') return new Response(null, {status: 204, headers: c.headers});
    if(url.pathname !== '/entries') return json({error: 'not found'}, 404, c.headers);

    if(req.method === 'POST'){
      if(!c.ok) return json({error: 'origin not allowed'}, 403, c.headers);
      const body = await req.text();
      if(body.length > 2000) return json({error: 'too large'}, 413, c.headers);
      let e; try{ e = JSON.parse(body); }catch(err){ return json({error: 'bad json'}, 400, c.headers); }
      const id = clean(e.id, 32).replace(/[^a-z0-9]/gi, '');
      const nick = clean(e.nick, 12) || '新船員';
      const skill = SKILLS.has(e.skill) ? e.skill : null;
      if(!id || !skill) return json({error: 'bad entry'}, 400, c.headers);
      const at = Date.now();
      await env.DB.prepare('INSERT OR IGNORE INTO entries (id, nick, skill, title, at) VALUES (?, ?, ?, ?, ?)')
        .bind(id, nick, skill, clean(e.title, 40), at).run();
      return json({ok: true, at}, 200, c.headers);
    }

    if(req.method === 'GET'){
      const since = Number(url.searchParams.get('since'));
      let rows;
      if(Number.isFinite(since) && since > 0){
        rows = (await env.DB.prepare('SELECT id, nick, skill, title, at FROM entries WHERE at > ? ORDER BY at ASC LIMIT 50').bind(since).all()).results;
        return json({entries: rows}, 200, c.headers);
      }
      const limit = Math.min(50, Math.max(0, Number(url.searchParams.get('limit')) || 12));
      rows = (await env.DB.prepare('SELECT id, nick, skill, title, at FROM entries ORDER BY at DESC LIMIT ?').bind(limit).all()).results.reverse();
      const total = (await env.DB.prepare('SELECT COUNT(*) AS n FROM entries').first()).n;
      return json({entries: rows, total}, 200, c.headers);
    }
    return json({error: 'method not allowed'}, 405, c.headers);
  }
};
