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
  let ctx = null, master = null, musicBus = null, sfxBus = null, sampleBus = null, noiseBuf = null;
  let muted = false; try{ muted = localStorage.getItem(KEY) === '1'; }catch(e){}
  let want = null, playing = null, sched = null, ambience = null, unlockedAt = -1e9, nowPlaying = '';
  const toggles = [];

  const midi = n => 440 * Math.pow(2, (n - 69) / 12);

  function unlock(){
    // the gesture that first creates or wakes the audio only turns sound on (see toggle below)
    if(!ctx || ctx.state !== 'running') unlockedAt = performance.now();
    if(!ctx){
      const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      master.connect(comp); comp.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = .5; musicBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = .8; sfxBus.connect(master);
      // recorded effects get their own limiter and a gentle top-end roll-off, so overlapping fireworks never distort
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -12; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .002; lim.release.value = .2;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500; lp.Q.value = .5;
      sampleBus = ctx.createGain(); sampleBus.gain.value = .9; sampleBus.connect(lp); lp.connect(lim); lim.connect(sfxBus);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const go = () => { if(want !== playing) startMusic(want); loadSamples(); refresh(); };
    if(ctx.state !== 'running') ctx.resume().then(go, () => {}); else go();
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
      tone([620, 700, 780, 700][Math.floor(Math.random() * 4)], t, .07, {type:'triangle', attack:.003, gain:.03, lp:2400});
    },
    ding(t){ tone(1318, t, .5, {type:'sine', gain:.08}); tone(1046, t + .14, .7, {type:'sine', gain:.08}); },
    chime(t){ [72, 76, 79, 84].forEach((n, i) => { tone(midi(n), t + i * .1, .7, {type:'sine', gain:.07}); tone(midi(n + 12), t + i * .1, .35, {type:'triangle', gain:.02}); }); },
    board(t){ tone(420, t, .16, {slide:880, slideT:.1, gain:.07}); tone(midi(88), t + .1, .5, {type:'sine', gain:.05}); },
    horn(t){
      [110, 164.8].forEach(f => { tone(f, t, 1.6, {type:'sawtooth', attack:.12, gain:.06, lp:700}); tone(f * 1.005, t, 1.6, {type:'sawtooth', attack:.12, gain:.04, lp:700}); });
    },
    pop(t){ for(let i = 0; i < 4; i++){ const s = t + i * .07 + Math.random() * .03, f = 700 + Math.random() * 300; tone(f, s, .09, {type:'sine', slide:f * .35, slideT:.05, attack:.002, gain:.12}); noise(s, .09, {filter:'lowpass', freq:3000, attack:.004, gain:.03}); } tone(500, t + .02, .18, {slide:1100, slideT:.12, attack:.01, gain:.035}); },
    firework(t){
      // rocket whistle going up, then a sharp crack with a low thump, then sparkling crackles
      tone(900, t, .6, {type:'sine', slide:2300, slideT:.55, attack:.06, gain:.025});
      tone(1800, t, .6, {type:'sine', slide:4600, slideT:.55, attack:.06, gain:.006});
      const b = t + .62;
      noise(b, .09, {filter:'lowpass', freq:5000, attack:.001, gain:.32});
      noise(b, .25, {freq:900, q:.7, attack:.001, gain:.16});
      tone(150, b, .45, {type:'sine', slide:40, slideT:.35, attack:.002, gain:.32});
      for(let i = 0; i < 10; i++) hat(b + .12 + Math.random() * .7, .025 + Math.random() * .025, .1, sfxBus);
    },
    shutter(t){ noise(t, .06, {freq:2200, q:.8, attack:.002, gain:.07}); tone(1400, t, .05, {type:'triangle', slide:700, attack:.002, gain:.03}); noise(t + .08, .08, {freq:1600, q:.8, attack:.003, gain:.06}); tone(900, t + .08, .06, {type:'triangle', slide:500, attack:.003, gain:.025}); },
    fanfare(t){
      [60, 64, 67].forEach((n, i) => tone(midi(n + 12), t + i * .1, .18, {gain:.08}));
      [60, 64, 67, 72].forEach(n => tone(midi(n + 12), t + .32, 1.1, {gain:.05, attack:.02}));
      [72, 76, 79, 84].forEach((n, i) => tone(midi(n + 12), t + .32 + i * .07, .6, {type:'sine', gain:.035}));
    }
  };
  /* Recorded effects (CC0, see sfx/LICENSE-sfx.txt). They load after the first tap; until then, or if a
     file can't be decoded, the code-made sounds above play instead. */
  const SAMPLE_FILES = {
    firework:{files:['sfx/firework-1.m4a', 'sfx/firework-2.m4a', 'sfx/firework-3.m4a'], gain:.75, rate:[.9, 1.02]},
    pop:{files:['sfx/popper-1.m4a', 'sfx/popper-2.m4a'], gain:.6, rate:[1, 1.12], twice:true}
  };
  const samples = {};
  let samplesLoading = false;
  function loadSamples(){
    if(samplesLoading || !ctx) return; samplesLoading = true;
    Object.entries(SAMPLE_FILES).forEach(([name, def]) => {
      def.files.forEach(url => fetch(url).then(r => { if(!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); })
        .then(ab => new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)))
        .then(buf => (samples[name] = samples[name] || []).push(buf))
        .catch(err => console.warn('sound file unavailable, using the built-in sound', err)));
    });
  }
  function playSample(buf, t, gain, rate){
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.playbackRate.value = rate; g.gain.value = gain;
    src.connect(g); g.connect(sampleBus); src.start(t);
  }
  function sfx(name){
    if(!ready()) return;
    const t = ctx.currentTime + .01, def = SAMPLE_FILES[name], bufs = samples[name];
    try{
      if(def && bufs && bufs.length){
        const r = () => def.rate[0] + Math.random() * (def.rate[1] - def.rate[0]);
        playSample(bufs[Math.floor(Math.random() * bufs.length)], t, def.gain, r());
        if(def.twice) playSample(bufs[Math.floor(Math.random() * bufs.length)], t + .09 + Math.random() * .06, def.gain * .7, r());
        return;
      }
      if(SFX[name]) SFX[name](t);
    }catch(e){}
  }

  /* ---------- background music ---------- */
  /* Playlists: each page cycles through several songs (shuffled, never the same one twice in a row).
     Every song is ~1.5 minutes: intro, verse A, chorus B, A, B, a drum-less break, A and B an octave up,
     A, B, outro. Melodies are written as scale degrees, 16 characters per bar (one per 16th note):
       1–7 = degrees of the major scale, 8 9 a b c = 1 2 3 4 5 an octave higher, 0 = 7 an octave lower,
       '-' = hold the previous note, '.' = rest.
     Chords are scale degrees too (1 = I, 6 = vi …). Grooves are defined in GROOVES below. */
  const TRACKS = {
    breeze:  {title:'海風', key:53, bpm:116, groove:'island',  lead:'marimba', prog:[1, 5, 6, 4],
      A:['3-5-8---5-3-5-6-', '7-5-7-9-7---5---', '6-8-6-5-3---1---', '4-6-8-6-6-5-4---'],
      B:['8-7-8-9-8---5---', '7-6-7-9-5---2---', '6-5-6-8-a---8---', '8-6-4-6-8---6---']},
    deck:    {title:'甲板派對', key:55, bpm:124, groove:'four', lead:'pluck', prog:[1, 6, 4, 5], sparkle:true,
      A:['1-3-5-3-1-3-5-8-', '6---8-6-3---1---', '4-6-8-6-4-6-8---', '7-6-5-4-2-------'],
      B:['8---5-8-a-8---5-', '6---8-6-3-------', '4-4-6-8-b-8-6-4-', '5---7---9-------']},
    seagull: {title:'海鷗搖擺', key:58, bpm:108, groove:'shuffle', lead:'bell', prog:[1, 4, 5, 1],
      A:['1-3-5-6-5---3---', '4-6-8-6-4---6---', '5-7-9-7-5-4-2---', '3-2-1-----------'],
      B:['8-8-5-3-8-8-5-3-', '6-6-4-3-6-6-4---', '5-5-7-9-7-5-2---', '1-------3---5---']},
    lantern: {title:'港邊市集', key:48, bpm:132, groove:'oompah', lead:'whistle', prog:[1, 4, 5, 1],
      A:['5-5-5-3-5---8---', '6-6-6-4-6---8---', '7-7-7-5-9---7---', '8---5---3---1---'],
      B:['3-4-5-8-5-4-3-1-', '4-5-6-8-6-4-1---', '2-4-5-7-9-7-5-4-', '3-------1-------']},
    golden:  {title:'夕陽航線', key:50, bpm:112, groove:'halftime', lead:'marimba', prog:[6, 4, 1, 5],
      A:['6---8-6-5-3---1-', '4---6-4-1-6---4-', '1---3-5-8-5---3-', '5---7-5-2-------'],
      B:['3-3-1-3-6-5-3---', '4-4-6-8-6---4---', '5-5-3-5-8---5---', '7-7-5-7-9-------']},
    ready:   {title:'準備面試', key:48, bpm:128, groove:'four', lead:'marimba', prog:[1, 5, 6, 4], sparkle:true,
      A:['5-5-8-5-3-1-3-5-', '7-5-2-5-7---5---', '6-8-6-3-1-3-6---', '4-6-8-6-4---3-2-'],
      B:['8-9-a-9-8---5---', '7-8-9-8-7---5---', '6-7-8-7-6---3---', '4-5-6-5-4-2-1---']},
    quiz:    {title:'搶答時間', key:57, bpm:116, groove:'shuffle', lead:'pluck', prog:[1, 6, 2, 5],
      A:['1-3-5-3-5-6-3-1-', '6-8-6-5-3---1---', '2-4-6-4-2-4-6---', '5-4-2-7-5-------'],
      B:['8---7-6-5---3---', '6---8-6-3---1---', '4---6-8-6---4---', '5---7---9---7---']},
    spotlight:{title:'聚光燈', key:55, bpm:120, groove:'island', lead:'bell', prog:[4, 5, 1, 6],
      A:['4-6-8-6-4---6---', '5-7-9-7-5---2---', '3-5-8-5-3-1-3-5-', '6---8-6-3-------'],
      B:['8-8-6-8-b---8---', '9-9-7-9-c---9---', '8-8-5-8-a-8-5-3-', '6-5-3-1-6-------']}
  };
  const PLAYLISTS = {
    harbor:{tracks:['breeze', 'deck', 'seagull', 'lantern', 'golden'], sea:true},
    interview:{tracks:['ready', 'quiz', 'spotlight'], sea:false}
  };
  // drum, bass and chord patterns on a 16-step bar; bass entries are [step, chord note: 0 root, 1 third, 2 fifth, 3 octave]
  const GROOVES = {
    island:  {swing:.14, kick:[0, 7, 8], clap:[4, 12], hat:[2, 6, 10, 14], stab:[2, 6, 10, 14], stabLen:.09,
              bass:[[0, 0], [3, 0], [6, 3], [8, 0], [11, 0], [14, 3]]},
    four:    {swing:0, kick:[0, 4, 8, 12], clap:[4, 12], hat:[2, 6, 10, 14], hat16:true, stab:[0, 3, 6, 10, 12], stabLen:.12,
              bass:[[0, 0], [2, 3], [4, 0], [6, 3], [8, 0], [10, 3], [12, 0], [14, 3]]},
    shuffle: {swing:.33, kick:[0, 8, 11], clap:[4, 12], hat:[0, 2, 4, 6, 8, 10, 12, 14], stab:[2, 10], stabLen:.14,
              bass:[[0, 0], [4, 1], [8, 2], [12, 1]]},
    oompah:  {swing:0, kick:[0, 8], clap:[], hat:[4, 12], stab:[4, 12], stabLen:.16,
              bass:[[0, 0], [8, 2]]},
    halftime:{swing:.1, kick:[0, 3, 10], clap:[8], hat:[0, 2, 4, 6, 8, 10, 12, 14], hat16:true, stab:[0, 11], stabLen:.4,
              bass:[[0, 0], [3, 0], [10, 2], [14, 3]]}
  };
  const SCALE = [0, 2, 4, 5, 7, 9, 11];
  const DEG = {'0':-1, '1':0, '2':2, '3':4, '4':5, '5':7, '6':9, '7':11, '8':12, '9':14, 'a':16, 'b':17, 'c':19};
  function chordOf(tr, degree){
    // diatonic triad in root position plus the octave, kept between F2 and E3 at the root
    const i = degree - 1, deg = n => SCALE[(i + n) % 7] + 12 * Math.floor((i + n) / 7);
    let root = 41 + ((tr.key + deg(0) - 41) % 12 + 12) % 12;
    return [0, deg(2) - deg(0), deg(4) - deg(0), 12].map(o => root + o);
  }
  function parseMelody(bars){
    const notes = [];
    bars.join('').split('').forEach((c, i) => {
      if(c in DEG) notes.push({at:i, semi:DEG[c], len:1});
      else if(c === '-' && notes.length && notes[notes.length - 1].at + notes[notes.length - 1].len === i) notes[notes.length - 1].len += 1;
    });
    return notes;
  }
  function arrange(tr){
    const mel = {A:parseMelody(tr.A), B:parseMelody(tr.B)}, bars = [];
    const phrase = (m, o = {}) => { for(let b = 0; b < 4; b++) bars.push(Object.assign({mel:m, b, chord:tr.prog[b], drums:true}, o)); };
    bars.push({b:0, chord:tr.prog[0], drums:false, intro:true}, {b:1, chord:tr.prog[1], drums:false, intro:true});
    phrase('A'); phrase('B'); phrase('A'); phrase('B');
    phrase('A', {drums:false}); phrase('B', {drums:false, build:true});
    phrase('A', {up:true}); phrase('B', {up:true});
    phrase('A'); phrase('B');
    bars.push({b:0, chord:tr.prog[3], drums:false, outro:true}, {b:0, chord:1, drums:false, outro:true, last:true});
    return {bars, mel};
  }
  const LEADS = {
    marimba(f, t, len, g, dest){ tone(f, t, Math.max(.3, len), {type:'sine', gain:g, dest}); tone(f * 4, t, .06, {type:'sine', gain:g * .25, dest}); },
    pluck(f, t, len, g, dest){ tone(f, t, Math.max(.18, len * .9), {type:'triangle', gain:g * 1.1, lp:3000, dest}); tone(f * 2, t, .1, {type:'sine', gain:g * .3, dest}); },
    bell(f, t, len, g, dest){ tone(f, t, Math.max(.6, len * 1.4), {type:'sine', gain:g * .9, dest}); tone(f * 2.76, t, .25, {type:'sine', gain:g * .18, dest}); },
    whistle(f, t, len, g, dest){ tone(f, t, Math.max(.16, len * .95), {type:'square', gain:g * .45, lp:1800, attack:.02, dest}); }
  };
  // Drum-machine hi-hat: six detuned square waves (the classic metallic cymbal recipe) through a band-pass,
  // with a soft 1 ms attack and a natural decay, instead of a bare noise blip that reads as a click.
  const HAT_RATIOS = [2, 3, 4.16, 5.43, 6.79, 8.21];
  function hat(t, g, len, dest){
    const bp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), env = ctx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 10000; bp.Q.value = .8;
    hp.type = 'highpass'; hp.frequency.value = 7000;
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(g, t + .001);
    env.gain.exponentialRampToValueAtTime(g * .25, t + len * .35); env.gain.exponentialRampToValueAtTime(.0001, t + len);
    bp.connect(hp); hp.connect(env); env.connect(dest);
    HAT_RATIOS.forEach(r => { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 40 * r; o.connect(bp); o.start(t); o.stop(t + len + .02); });
  }
  // Hand clap: three fast bursts a few ms apart, then a short reverb-like tail.
  function clap(t, g, dest){
    [0, .011, .022].forEach(d => noise(t + d, .02, {freq:1300, q:1.1, attack:.001, gain:g * .8, dest}));
    noise(t + .03, .16, {freq:1200, q:.9, attack:.004, gain:g * .6, dest});
  }
  // plays one 16th-note step of a song
  function playStep(tr, song, bi, k, t0, bus){
    const gv = GROOVES[tr.groove], bar = song.bars[bi], grid = 60 / tr.bpm / 4;
    const t = t0 + (k % 2 ? gv.swing * grid : 0), ch = chordOf(tr, bar.chord);
    const drums = bar.drums, fill = drums && bar.b === 3 && k >= 12 && song.bars[bi + 1] && song.bars[bi + 1].drums !== false;
    if(bar.last){ if(k === 0) ch.forEach(n => tone(midi(n + 12), t, grid * 16, {type:'sine', attack:.05, gain:.02, dest:bus})); return; }
    // drums
    if(drums && gv.kick.includes(k) && !(fill && k > 12)) tone(150, t, .16, {type:'sine', slide:42, slideT:.12, gain:.32, dest:bus});
    if(drums && (gv.clap.includes(k) || (fill && k >= 13))) clap(t, fill && k > 12 ? .07 : .11, bus);
    if(bar.build && k % (bar.b < 2 ? 4 : 2) === 0) hat(t, .012 + .006 * bar.b, .06, bus);
    if(gv.hat.includes(k) && !bar.outro) hat(t, drums ? .05 : .025, .09, bus);
    else if(gv.hat16 && drums) hat(t, .016, .045, bus);
    // bass
    if(!bar.intro) gv.bass.forEach(([at, idx]) => { if(at === k){ const n = 36 + ch[0] % 12 + (ch[idx] - ch[0]); tone(midi(n), t, .2, {type:'triangle', gain:drums ? .11 : .07, lp:900, dest:bus}); tone(midi(n), t, .2, {type:'sine', gain:drums ? .07 : .05, dest:bus}); } });
    // chords
    if(gv.stab.includes(k)) ch.forEach(n => tone(midi(n + 12), t, gv.stabLen, {type:'triangle', gain:.022, lp:2600, dest:bus}));
    if(k === 0) ch.forEach(n => tone(midi(n + 12), t, grid * 16, {type:'sine', attack:.25, gain:drums ? .01 : .016, dest:bus}));
    // melody
    if(bar.mel){
      const lead = LEADS[tr.lead], base = tr.key + 12 + (bar.up ? 12 : 0);
      song.mel[bar.mel].forEach(nt => { if(nt.at === bar.b * 16 + k) lead(midi(base + nt.semi), t, nt.len * grid, bar.up ? .042 : .05, bus); });
    }
    if(tr.sparkle && drums && k % 2 === 1 && (bar.up || bar.mel === 'B')) tone(midi(ch[(k >> 1) % 4] + 36), t, .08, {type:'sine', gain:.012, dest:bus});
  }
  function shuffled(list, avoidFirst){
    const a = list.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if(a.length > 1 && a[0] === avoidFirst) a.push(a.shift());
    return a;
  }
  function startMusic(name){
    stopMusic();
    playing = name;
    if(!name || !ctx) return;
    const pl = PLAYLISTS[name]; if(!pl) return;
    const bus = ctx.createGain(); bus.gain.setValueAtTime(0, ctx.currentTime); bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.5); bus.connect(musicBus);
    let order = shuffled(pl.tracks), oi = 0, tr = TRACKS[order[0]], song = arrange(tr), bi = 0, k = 0, next = ctx.currentTime + .1;
    nowPlaying = tr.title;
    sched = setInterval(() => {
      if(!ctx || ctx.state !== 'running') return;
      while(next < ctx.currentTime + .25){
        playStep(tr, song, bi, k, next, bus);
        next += 60 / tr.bpm / 4; k += 1;
        if(k === 16){
          k = 0; bi += 1;
          if(bi >= song.bars.length){
            oi += 1; if(oi >= order.length){ order = shuffled(pl.tracks, order[order.length - 1]); oi = 0; }
            tr = TRACKS[order[oi]]; song = arrange(tr); bi = 0; nowPlaying = tr.title;
          }
        }
      }
    }, 50);
    sched.bus = bus;
    if(pl.sea) ambience = sea(bus);
  }
  function sea(bus){
    // soft waves: low-passed noise that swells slowly
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true; f.type = 'lowpass'; f.frequency.value = 420;
    g.gain.value = .05; lfo.frequency.value = .09; lg.gain.value = .035; lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(bus); src.start(); lfo.start();
    return [src, lfo];
  }
  // testing aid: renders a song (by id, e.g. 'breeze') to an AudioBuffer, from bar `fromBar`, without needing a sound card
  async function render(id, secs = 20, fromBar = 0){
    const tr = TRACKS[id]; if(!tr) return null;
    const saved = ctx, oc = new OfflineAudioContext(2, 44100 * secs, 44100);
    if(!noiseBuf){ noiseBuf = oc.createBuffer(1, 88200, 44100); const d = noiseBuf.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    ctx = oc;
    try{
      const comp = oc.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(oc.destination);
      const bus = oc.createGain(); bus.gain.value = .5; bus.connect(comp);
      const song = arrange(tr), grid = 60 / tr.bpm / 4;
      for(let i = fromBar * 16, t = .05; t < secs && i < song.bars.length * 16; i++, t += grid) playStep(tr, song, Math.floor(i / 16), i % 16, t, bus);
    } finally { ctx = saved; }
    return oc.startRendering();
  }
  const songInfo = () => Object.entries(TRACKS).map(([id, tr]) => ({id, title:tr.title, bpm:tr.bpm, groove:tr.groove, bars:arrange(tr).bars.length, seconds:Math.round(arrange(tr).bars.length * 240 / tr.bpm)}));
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

  window.ArkAudio = {music, sfx, toggle, render, songs:songInfo, get nowPlaying(){ return nowPlaying; }, get muted(){ return muted; }};
})();
