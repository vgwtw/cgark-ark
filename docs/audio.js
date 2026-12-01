/* 夢想方舟：背景音樂與音效
 *
 * 全部用 Web Audio 即時合成，不需要音檔，也沒有授權問題。
 *   ArkAudio.music('harbor' | 'interview' | null)  切換背景音樂（null = 停止）
 *   ArkAudio.sfx(name)                               播放音效，名稱見下方 SFX
 *   ArkAudio.toggle(el)                              把 el 變成「聲音開／關」按鈕
 *
 * 瀏覽器規定：要等使用者點過畫面一次，才能發出聲音。在那之前呼叫都會安靜地略過，
 * 點了之後音樂會自動開始。靜音設定會記在這台瀏覽器。
 * iPhone 開著「靜音模式」時，網頁聲音也會被靜音。
 */
(function(){
  const KEY = 'cgark-mute';
  let ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
  let muted = false; try{ muted = localStorage.getItem(KEY) === '1'; }catch(e){}
  let want = null, playing = null, sched = null, ambience = null, unlockedAt = -1e9;
  const toggles = [];

  const midi = n => 440 * Math.pow(2, (n - 69) / 12);

  function unlock(){
    if(!ctx){
      const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      master.connect(comp); comp.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = .5; musicBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = .8; sfxBus.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const go = () => { if(want !== playing) startMusic(want); refresh(); };
    if(ctx.state !== 'running'){ unlockedAt = performance.now(); ctx.resume().then(go, () => {}); } else go();
  }
  ['pointerdown', 'keydown', 'touchend'].forEach(ev => addEventListener(ev, unlock, true));
  document.addEventListener('visibilitychange', () => {
    if(!ctx) return;
    document.hidden ? ctx.suspend() : ctx.resume();
  });
  const ready = () => ctx && ctx.state === 'running' && !muted;

  /* ---------- building blocks ---------- */
  function tone(f, t, dur, o = {}){
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'triangle'; osc.frequency.setValueAtTime(f, t);
    if(o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t + (o.slideT || dur));
    if(o.detune) osc.detune.value = o.detune;
    const a = o.attack || .005, peak = o.gain == null ? .1 : o.gain;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let out = g;
    if(o.lp){ const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; g.connect(f2); out = f2; }
    osc.connect(g); out.connect(o.dest || sfxBus);
    osc.start(t); osc.stop(t + dur + .05);
  }
  function noise(t, dur, o = {}){
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    f.type = o.filter || 'bandpass'; f.frequency.setValueAtTime(o.freq || 1800, t); f.Q.value = o.q || 1;
    if(o.sweep) f.frequency.exponentialRampToValueAtTime(o.sweep, t + dur);
    const a = o.attack || .003, peak = o.gain == null ? .1 : o.gain;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(o.dest || sfxBus);
    src.start(t, Math.random()); src.stop(t + dur + .05);
  }

  /* ---------- sound effects ---------- */
  let lastBlip = 0;
  const SFX = {
    tap(t){ tone(700, t, .09, {slide:1100, slideT:.05, gain:.07}); },
    select(t){ tone(660, t, .1, {gain:.07}); tone(990, t + .07, .14, {gain:.07}); },
    blip(t){
      if(t - lastBlip < .055) return; lastBlip = t;
      tone([620, 700, 780, 700][Math.floor(Math.random() * 4)], t, .045, {type:'square', gain:.018, lp:2400});
    },
    ding(t){ tone(1318, t, .5, {type:'sine', gain:.08}); tone(1046, t + .14, .7, {type:'sine', gain:.08}); },
    chime(t){ [72, 76, 79, 84].forEach((n, i) => { tone(midi(n), t + i * .1, .7, {type:'sine', gain:.07}); tone(midi(n + 12), t + i * .1, .35, {type:'triangle', gain:.02}); }); },
    board(t){ tone(420, t, .16, {slide:880, slideT:.1, gain:.07}); tone(midi(88), t + .1, .5, {type:'sine', gain:.05}); },
    horn(t){
      [110, 164.8].forEach(f => { tone(f, t, 1.6, {type:'sawtooth', attack:.12, gain:.06, lp:700}); tone(f * 1.005, t, 1.6, {type:'sawtooth', attack:.12, gain:.04, lp:700}); });
    },
    pop(t){ for(let i = 0; i < 4; i++){ const s = t + i * .05 + Math.random() * .03; noise(s, .07, {freq:2400 + Math.random() * 1500, q:2, gain:.12}); tone(300, s, .08, {slide:900, gain:.04}); } },
    firework(t){
      noise(t, .55, {filter:'highpass', freq:600, sweep:3500, attack:.4, gain:.03});
      noise(t + .55, 1.1, {filter:'lowpass', freq:500, sweep:120, gain:.25});
      for(let i = 0; i < 9; i++) noise(t + .7 + Math.random() * .7, .03, {filter:'highpass', freq:4000, gain:.06});
    },
    shutter(t){ noise(t, .025, {filter:'highpass', freq:3000, gain:.12}); noise(t + .06, .04, {filter:'highpass', freq:2500, gain:.1}); },
    fanfare(t){
      [60, 64, 67].forEach((n, i) => tone(midi(n + 12), t + i * .1, .18, {gain:.08}));
      [60, 64, 67, 72].forEach(n => tone(midi(n + 12), t + .32, 1.1, {gain:.05, attack:.02}));
      [72, 76, 79, 84].forEach((n, i) => tone(midi(n + 12), t + .32 + i * .07, .6, {type:'sine', gain:.035}));
    }
  };
  function sfx(name){
    if(!ready() || !SFX[name]) return;
    try{ SFX[name](ctx.currentTime + .01); }catch(e){}
  }

  /* ---------- background music ---------- */
  // Both tunes run on a 16th-note grid, one chord per bar, I–V–vi–IV.
  // harbor: island pop in F (off-beat chord "skank", marimba hook, light swing)
  // interview: bouncy pop in C (four-on-the-floor kick, syncopated chord stabs, sparkle arpeggio)
  const THEMES = {
    harbor:{bpm:116, swing:.14, sea:true,
      chords:[[53, 57, 60, 65], [48, 52, 55, 60], [50, 53, 57, 62], [46, 50, 53, 58]],
      kick:[0, 7, 8], clap:[4, 12], hat:[2, 6, 10, 14], stab:[2, 6, 10, 14], stabLen:.09,
      bass:[[0, 0], [3, 0], [6, 12], [8, 0], [11, 0], [14, 12]],
      hook:[[0, 2], [3, 1], [6, 2], [8, 3], [10, 2], [12, 1], [14, 0]],
      hook2:[[0, 3], [2, 2], [4, 1], [7, 2], [10, 0], [12, 1], [13, 2]]},
    interview:{bpm:128, swing:0, sea:false,
      chords:[[48, 52, 55, 60], [43, 47, 50, 55], [45, 48, 52, 57], [41, 45, 48, 53]],
      kick:[0, 4, 8, 12], clap:[4, 12], hat:[2, 6, 10, 14], hat16:true, stab:[0, 3, 6, 10, 12], stabLen:.12,
      bass:[[0, 0], [2, 12], [4, 0], [6, 12], [8, 0], [10, 12], [12, 0], [14, 12]],
      hook:[[0, 3], [2, 2], [3, 3], [6, 1], [8, 2], [11, 3], [12, 2], [14, 1]],
      hook2:[[0, 1], [3, 2], [6, 3], [8, 3], [10, 2], [12, 0], [14, 1]],
      sparkle:true}
  };
  function marimba(f, t, g, dest){
    tone(f, t, .32, {type:'sine', gain:g, dest});
    tone(f * 4, t, .06, {type:'sine', gain:g * .25, dest});
  }
  function player(th, bus){
    const eighth = 60 / th.bpm / 4;
    return (t0, s) => {
      const bar = Math.floor(s / 16), k = s % 16, ch = th.chords[bar % th.chords.length];
      const t = t0 + (k % 2 ? th.swing * eighth : 0);
      const fill = bar % 4 === 3 && k >= 12, intro = bar < 1;
      const root = ch[0] % 12 + 36;
      // drums
      if(!intro && th.kick.includes(k) && !(fill && k > 12)) tone(150, t, .16, {type:'sine', slide:42, slideT:.12, gain:.32, dest:bus});
      if(!intro && (th.clap.includes(k) || (fill && k >= 13))){ noise(t, .14, {freq:1700, q:.8, gain:fill && k > 12 ? .07 : .11, dest:bus}); noise(t + .012, .1, {freq:2400, q:1, gain:.05, dest:bus}); }
      if(th.hat.includes(k)) noise(t, .04, {filter:'highpass', freq:8000, gain:.035, dest:bus});
      else if(th.hat16 && !intro) noise(t, .025, {filter:'highpass', freq:9000, gain:.012, dest:bus});
      // bouncing bass
      th.bass.forEach(([at, up]) => { if(at === k && !intro){ tone(midi(root + up), t, .2, {type:'triangle', gain:.11, lp:900, dest:bus}); tone(midi(root + up), t, .2, {type:'sine', gain:.07, dest:bus}); } });
      // chord stabs
      if(th.stab.includes(k)) ch.forEach(n => tone(midi(n + 12), t, th.stabLen, {type:'triangle', gain:.022, lp:2600, dest:bus}));
      // soft pad underneath, once per bar
      if(k === 0) ch.forEach(n => tone(midi(n + 12), t, eighth * 16, {type:'sine', attack:.25, gain:.01, dest:bus}));
      // hook melody: two alternating phrases, rests on the intro bar
      if(!intro){
        const hook = bar % 2 ? th.hook2 : th.hook;
        hook.forEach(([at, i]) => { if(at === k) marimba(midi(ch[i] + 24), t, .05, bus); });
      }
      if(th.sparkle && k % 2 === 1 && bar % 2 === 1) tone(midi(ch[(k >> 1) % 4] + 36), t, .08, {type:'sine', gain:.012, dest:bus});
    };
  }
  function startMusic(name){
    stopMusic();
    playing = name;
    if(!name || !ctx) return;
    const th = THEMES[name]; if(!th) return;
    const bus = ctx.createGain(); bus.gain.setValueAtTime(0, ctx.currentTime); bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.5); bus.connect(musicBus);
    const grid = 60 / th.bpm / 4, play = player(th, bus);   // grid = one 16th note
    let step = 0, next = ctx.currentTime + .1;
    sched = setInterval(() => {
      if(!ctx || ctx.state !== 'running') return;
      while(next < ctx.currentTime + .25){ play(next, step); step += 1; next += grid; }
    }, 50);
    sched.bus = bus;
    if(th.sea) ambience = sea(bus);
  }
  function sea(bus){
    // soft waves: low-passed noise that swells slowly
    {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      src.buffer = noiseBuf; src.loop = true; f.type = 'lowpass'; f.frequency.value = 420;
      g.gain.value = .05; lfo.frequency.value = .09; lg.gain.value = .035; lfo.connect(lg); lg.connect(g.gain);
      src.connect(f); f.connect(g); g.connect(bus); src.start(); lfo.start();
      return [src, lfo];
    }
  }
  // testing aid: renders `secs` seconds of a tune to an AudioBuffer (no sound card, no unlock needed)
  async function render(name, secs = 20){
    const th = THEMES[name]; if(!th) return null;
    const saved = ctx, savedNoise = noiseBuf, oc = new OfflineAudioContext(2, 44100 * secs, 44100);
    if(!noiseBuf){ noiseBuf = oc.createBuffer(1, 88200, 44100); const d = noiseBuf.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    ctx = oc;
    try{
      const comp = oc.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(oc.destination);
      const bus = oc.createGain(); bus.gain.value = .5; bus.connect(comp);
      const grid = 60 / th.bpm / 4, play = player(th, bus);
      for(let i = 0, t = .05; t < secs; i++, t += grid) play(t, i);
      if(th.sea) sea(bus);
    } finally { ctx = saved; }
    const buf = await oc.startRendering(); noiseBuf = savedNoise || noiseBuf; return buf;
  }
  function stopMusic(){
    if(sched){
      clearInterval(sched); const bus = sched.bus, t = ctx.currentTime;
      bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0, t + 1.2);
      const amb = ambience; setTimeout(() => { if(amb) amb.forEach(n => { try{ n.stop(); }catch(e){} }); bus.disconnect(); }, 1400);
      sched = null; ambience = null;
    }
    playing = null;
  }
  function music(name){
    want = name || null;
    if(ctx && ctx.state === 'running' && want !== playing) startMusic(want);
  }

  /* ---------- mute toggle ---------- */
  function refresh(){
    const on = !muted && ctx && ctx.state === 'running';
    toggles.forEach(el => {
      el.classList.toggle('on', !!on); el.classList.toggle('locked', !ctx || ctx.state !== 'running');
      el.setAttribute('aria-pressed', String(!muted));
      el.setAttribute('aria-label', muted ? '開啟聲音' : '關閉聲音');
      el.title = !ctx || ctx.state !== 'running' ? '點一下開啟聲音' : muted ? '開啟聲音' : '關閉聲音';
    });
  }
  function setMuted(m){
    muted = m; try{ localStorage.setItem(KEY, m ? '1' : '0'); }catch(e){}
    if(master){ const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(m ? 0 : 1, t, .05); }
    refresh();
  }
  function toggle(el){
    toggles.push(el);
    el.addEventListener('click', () => {
      // the click that switched audio on only switches it on; later clicks mute / unmute
      if(performance.now() - unlockedAt < 800){ if(muted) setMuted(false); }
      else setMuted(!muted);
    });
    refresh();
  }

  window.ArkAudio = {music, sfx, toggle, render, get muted(){ return muted; }};
})();
