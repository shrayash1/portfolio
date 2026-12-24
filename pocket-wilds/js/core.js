const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const RUN_LENGTH = 600, WORLD_R = 160, MAP_SPAN = WORLD_R * 2.3;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TYPE_COLOR = { fire: '#f08030', water: '#6890f0', grass: '#78c850', ground: '#d8b860', rock: '#b8a038' };
const cap = s => s[0].toUpperCase() + s.slice(1);
function readJSON(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }
function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
// onload rather than img.decode(): decode() can stall while the tab is in the background.
const loadImage = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const KEY_DEFAULTS = { fs: 'KeyG', jump: 'Space', dash: 'ShiftLeft', ult: 'KeyR', interact: 'KeyE', map: 'Tab', pause: 'KeyP', mute: 'KeyM', reroll: 'KeyF', skip: 'KeyX', ball: 'KeyB' };
const SET = Object.assign({ sens: 1, invertY: false, shake: !reduceMotion, shakeAmt: 1, popups: true, dmgNums: true, sfxVol: .8, musicVol: .6, master: .9, muted: false, muteBg: true,
  autoFs: true, quality: 'high', fps: 0, showFps: false, camDist: 11.5, fov: 55, autoUlt: false, showRadar: true, showStreak: true, showSlots: true, showHint: true }, readJSON('pocketwilds-settings'));
// Version 2 moved the ultimate to R and made E interact: older saved keys reset once.
if (SET.keysV !== 2) { SET.keys = {}; SET.keysV = 2; }
SET.keys = Object.assign({}, KEY_DEFAULTS, SET.keys);
