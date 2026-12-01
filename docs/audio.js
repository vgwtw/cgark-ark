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
  // F–Dm–B♭–C for the harbour (slow, two bars each); C–Am–F–G for the interview (lighter, one bar each)
  const THEMES = {
    harbor:{bpm:84, bars:2, chords:[[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 62]], arp:[0, 2, 1, 3, 2, 1, -1, 2], shaker:false, sea:true, bell:.22},
    interview:{bpm:108, bars:1, chords:[[48, 52, 55, 60], [45, 48, 52, 57], [41, 45, 48, 53], [43, 47, 50, 55]], arp:[0, 1, 2, 3, 2, 3, 1, 2], shaker:true, sea:false, bell:.12}
  };
  function startMusic(name){
    stopMusic();
    playing = name;
    if(!name || !ctx) return;
    const th = THEMES[name]; if(!th) return;
    const bus = ctx.createGain(); bus.gain.setValueAtTime(0, ctx.currentTime); bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 2); bus.connect(musicBus);
    const eighth = 60 / th.bpm / 2, stepsPerChord = 8 * th.bars;
    let step = 0, next = ctx.currentTime + .1;
    const play = (t, s) => {
      const ci = Math.floor(s / stepsPerChord) % th.chords.length, ch = th.chords[ci], inChord = s % stepsPerChord;
      if(inChord === 0) ch.forEach(n => { tone(midi(n + 12), t, eighth * stepsPerChord * 1.05, {type:'triangle', attack:.5, gain:.022, lp:1400, dest:bus}); tone(midi(n + 12), t, eighth * stepsPerChord * 1.05, {type:'sine', attack:.6, gain:.018, detune:7, dest:bus}); });
      if(s % 4 === 0) tone(midi(ch[0] - 12 >= 36 ? ch[0] - 12 : ch[0]), t, eighth * 3.5, {type:'sine', attack:.01, gain:.11, dest:bus});
      const a = th.arp[s % 8]; if(a >= 0) tone(midi(ch[a] + 24), t, eighth * 1.6, {type:'triangle', gain:.028, lp:3200, dest:bus});
      if(Math.random() < th.bell && s % 2 === 0) tone(midi(ch[Math.floor(Math.random() * 4)] + 36), t, 1.2, {type:'sine', gain:.014, dest:bus});
      if(th.shaker && s % 2 === 1) noise(t, .05, {filter:'highpass', freq:7000, gain:.02, dest:bus});
    };
    sched = setInterval(() => {
      if(!ctx || ctx.state !== 'running') return;
      while(next < ctx.currentTime + .25){ play(next, step); step += 1; next += eighth; }
    }, 50);
    sched.bus = bus;
    if(th.sea){
      // soft waves: low-passed noise that swells slowly
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      src.buffer = noiseBuf; src.loop = true; f.type = 'lowpass'; f.frequency.value = 420;
      g.gain.value = .05; lfo.frequency.value = .09; lg.gain.value = .035; lfo.connect(lg); lg.connect(g.gain);
      src.connect(f); f.connect(g); g.connect(bus); src.start(); lfo.start();
      ambience = [src, lfo];
    }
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

  window.ArkAudio = {music, sfx, toggle, get muted(){ return muted; }};
})();
