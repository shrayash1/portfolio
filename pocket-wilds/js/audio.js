// =====================================================================
// Audio: original 8-bit synth sounds and music.
// =====================================================================
const AUDIO = { ctx: null, sfx: null, music: null, last: {}, noise: null, step: 0, next: 0 };
function audioInit() {
  if (AUDIO.ctx) { if (AUDIO.ctx.state !== 'running') AUDIO.ctx.resume().then(soundBtn, soundBtn); return; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  const ctx = AUDIO.ctx = new C();
  AUDIO.startedAt = performance.now();
  // A compressor keeps the louder mix from clipping when many sounds overlap.
  const comp = ctx.createDynamicsCompressor();
  comp.connect(ctx.destination);
  AUDIO.master = ctx.createGain(); AUDIO.master.connect(comp);
  AUDIO.sfx = ctx.createGain(); AUDIO.sfx.connect(AUDIO.master);
  AUDIO.music = ctx.createGain(); AUDIO.music.connect(AUDIO.master);
  ctx.onstatechange = soundBtn;
  if (ctx.state !== 'running') ctx.resume().then(soundBtn, soundBtn);
  applyVolumes();
  soundBtn();
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  AUDIO.noise = b;
  AUDIO.next = ctx.currentTime + .1;
  setInterval(musicTick, 50);
}
function applyVolumes() {
  if (!AUDIO.ctx) return;
  AUDIO.master.gain.value = SET.muted || (SET.muteBg && document.hidden) ? 0 : SET.master;
  AUDIO.sfx.gain.value = SET.sfxVol * 1.6;
  AUDIO.music.gain.value = SET.musicVol * .45;
}
// Labels on the sound buttons say whether audio is actually playing.
function soundBtn() {
  const running = AUDIO.ctx?.state === 'running';
  const label = SET.muted ? 'Sound: off' : running ? 'Sound: on' : 'Sound: click to enable';
  document.querySelectorAll('.soundbtn').forEach(b => b.textContent = label);
}
function toggleMute() {
  // The click that first starts audio only switches sound on.
  if (performance.now() - (AUDIO.startedAt || 0) < 300) { SET.muted = false; applyVolumes(); soundBtn(); sfx('levelup'); return; }
  SET.muted = !SET.muted; writeJSON('pocketwilds-settings', SET); audioInit(); applyVolumes(); soundBtn(); if (!SET.muted) sfx('levelup'); }
function tone(t, { type = 'square', f = 440, f2 = f, dur = .12, vol = .25, out = AUDIO.sfx }) {
  const c = AUDIO.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2 !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
}
function hiss(t, { kind = 'bandpass', f = 1000, f2 = f, q = 1, dur = .2, vol = .3, out = AUDIO.sfx }) {
  const c = AUDIO.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
  s.buffer = AUDIO.noise; fl.type = kind; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
  if (f2 !== f) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(fl).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
const arp = (t, notes, step, opts) => notes.forEach((f, i) => tone(t + i * step, { ...opts, f }));
const SYNTH = {
  ember: t => { hiss(t, { kind: 'lowpass', f: 3000, f2: 500, dur: .2, vol: .25 }); tone(t, { type: 'sawtooth', f: 320, f2: 110, dur: .14, vol: .08 }); },
  flame: t => hiss(t, { f: 900, f2: 250, q: .8, dur: .45, vol: .35 }),
  watergun: t => hiss(t, { f: 2600, f2: 1400, q: 2, dur: .09, vol: .18 }),
  bubble: t => tone(t, { type: 'sine', f: 420, f2: 980, dur: .09, vol: .22 }),
  splash: t => hiss(t, { f: 1800, f2: 900, q: 1.5, dur: .16, vol: .2 }),
  vine: t => { hiss(t, { f: 500, f2: 2600, q: 2, dur: .16, vol: .25 }); tone(t + .16, { f: 1400, f2: 700, dur: .04, vol: .15 }); },
  leaf: t => hiss(t, { kind: 'highpass', f: 3500, dur: .08, vol: .15 }),
  stomp: t => { tone(t, { type: 'sine', f: 130, f2: 40, dur: .3, vol: .55 }); hiss(t, { kind: 'lowpass', f: 500, f2: 150, dur: .25, vol: .3 }); },
  hit: t => tone(t, { f: 240, f2: 110, dur: .06, vol: .12 }),
  super: t => { tone(t, { f: 700, f2: 350, dur: .07, vol: .16 }); tone(t + .05, { f: 940, dur: .08, vol: .12 }); },
  weak: t => tone(t, { type: 'triangle', f: 180, f2: 140, dur: .07, vol: .12 }),
  pop: t => tone(t, { type: 'triangle', f: 520, f2: 180, dur: .06, vol: .1 }),
  pickup: t => tone(t, { type: 'sine', f: 1250, f2: 1900, dur: .05, vol: .08 }),
  heal: t => arp(t, [660, 880, 1100], .06, { type: 'sine', dur: .12, vol: .15 }),
  hurt: t => { tone(t, { f: 170, f2: 60, dur: .14, vol: .22 }); hiss(t, { kind: 'lowpass', f: 1200, dur: .08, vol: .15 }); },
  levelup: t => arp(t, [523, 659, 784, 1047], .07, { dur: .14, vol: .14 }),
  evolve: t => arp(t, [392, 523, 659, 784, 1047, 1319, 1568], .09, { type: 'triangle', dur: .25, vol: .2 }),
  boss: t => { tone(t, { f: 110, f2: 104, dur: .6, vol: .25 }); tone(t + .3, { f: 98, f2: 92, dur: .6, vol: .25 }); },
  jump: t => tone(t, { type: 'square', f: 280, f2: 620, dur: .14, vol: .12 }),
  land: t => tone(t, { type: 'triangle', f: 140, f2: 70, dur: .08, vol: .2 }),
  dash: t => hiss(t, { kind: 'bandpass', f: 600, f2: 2400, q: 1.2, dur: .18, vol: .25 }),
  orbthrow: t => hiss(t, { f: 700, f2: 2200, q: 1.5, dur: .55, vol: .2 }),
  orbabsorb: t => { arp(t, [523, 784, 1047, 1568], .07, { type: 'sine', dur: .2, vol: .16 }); hiss(t, { kind: 'highpass', f: 3000, dur: .5, vol: .12 }); },
  orbtick: t => { tone(t, { type: 'triangle', f: 260, f2: 170, dur: .09, vol: .35 }); tone(t + .1, { type: 'triangle', f: 210, f2: 150, dur: .07, vol: .22 }); },
  orbclick: t => { tone(t, { f: 1400, dur: .04, vol: .25 }); arp(t + .12, [659, 784, 988, 1319, 1568, 2093], .09, { dur: .22, vol: .17 }); },
  ultReady: t => arp(t, [880, 1320], .08, { type: 'triangle', dur: .15, vol: .15 }),
  ult_fire: t => { hiss(t, { kind: 'lowpass', f: 2400, f2: 200, dur: 1.1, vol: .45 }); tone(t, { type: 'sawtooth', f: 90, f2: 45, dur: 1, vol: .12 }); },
  ult_water: t => { hiss(t, { f: 300, f2: 1800, q: .7, dur: .6, vol: .4 }); hiss(t + .5, { f: 1800, f2: 300, q: .7, dur: .7, vol: .35 }); },
  ult_grass: t => { arp(t, [523, 659, 784, 1047, 1319], .06, { type: 'sine', dur: .3, vol: .15 }); hiss(t, { kind: 'highpass', f: 2500, dur: .5, vol: .15 }); },
  ult_ground: t => { tone(t, { type: 'sine', f: 70, f2: 30, dur: 1.2, vol: .6 }); hiss(t, { kind: 'lowpass', f: 400, f2: 80, dur: 1.1, vol: .45 }); },
  rock: t => { tone(t, { type: 'triangle', f: 160, f2: 70, dur: .1, vol: .3 }); hiss(t, { kind: 'lowpass', f: 900, dur: .08, vol: .2 }); },
  warn: t => { tone(t, { f: 880, dur: .08, vol: .14 }); tone(t + .12, { f: 880, dur: .08, vol: .14 }); },
  item: t => arp(t, [784, 1175], .06, { type: 'triangle', dur: .1, vol: .16 }),
  crate: t => { hiss(t, { kind: 'lowpass', f: 1500, f2: 300, dur: .15, vol: .3 }); tone(t, { type: 'triangle', f: 220, f2: 90, dur: .1, vol: .2 }); },
  click: t => tone(t, { f: 900, dur: .03, vol: .06 }),
  unlock: t => arp(t, [659, 784, 988, 1319, 1568], .08, { dur: .2, vol: .16 }),
  freeze: t => { arp(t, [1568, 2093, 2637], .035, { type: 'sine', dur: .09, vol: .07 }); hiss(t, { kind: 'highpass', f: 5000, dur: .12, vol: .1 }); },
  win: t => arp(t, [523, 523, 784, 1047, 988, 1047], .12, { dur: .25, vol: .16 }),
  gameover: t => arp(t, [440, 349, 294, 220], .18, { type: 'triangle', dur: .35, vol: .18 }),
};
const SFX_GAP = { hit: .05, weak: .06, super: .08, pop: .04, pickup: .03, watergun: .09, bubble: .08, splash: .1, leaf: .1, flame: .12, ember: .06, rock: .08, crate: .06, freeze: .12 };
function sfx(name) {
  const c = AUDIO.ctx;
  if (!c || SET.sfxVol <= 0 || c.state !== 'running') return;
  const now = c.currentTime;
  if (now - (AUDIO.last[name] || 0) < (SFX_GAP[name] ?? .03)) return;
  AUDIO.last[name] = now;
  SYNTH[name]?.(now);
}
// Original loop: bass on the beat, arpeggiated lead, soft hat. Faster during a run.
const SONG = { bass: [110, 98, 87, 98], chords: [[440, 554, 659], [392, 494, 587], [349, 440, 523], [392, 494, 587]], lead: [0, 1, 2, 1, 2, 0, 1, 2] };
function musicTick() {
  const c = AUDIO.ctx;
  if (c.state !== 'running') return;
  if (SET.musicVol <= 0 || state === 'pause' || state === 'over') { AUDIO.next = c.currentTime + .1; return; }
  const stepDur = state === 'play' ? .13 : .19;
  while (AUDIO.next < c.currentTime + .15) {
    const i = AUDIO.step++, bar = Math.floor(i / 16) % 4, s = i % 16, ch = SONG.chords[bar], t = AUDIO.next;
    if (s % 4 === 0) tone(t, { type: 'triangle', f: SONG.bass[bar], dur: stepDur * 3, vol: .55, out: AUDIO.music });
    if (s % 2 === 0) tone(t, { type: 'square', f: ch[SONG.lead[(s / 2) % 8]] * (bar % 2 ? 1 : 2), dur: stepDur * 1.6, vol: .14, out: AUDIO.music });
    if (s % 4 === 2) hiss(t, { kind: 'highpass', f: 7000, dur: .03, vol: .12, out: AUDIO.music });
    AUDIO.next += stepDur;
  }
}
