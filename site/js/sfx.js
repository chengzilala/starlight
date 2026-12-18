// 星河圣诞树 · 轻音效：流星 / 点亮 / 心雨
// 纯 Web Audio 实时合成（不引入任何外部音频文件，无版权素材占用）；默认静音，可在「音乐与律动」里开关
const STORAGE_KEY = 'xinghe_sfx';

export function loadSfxPref() {
  try { return localStorage.getItem(STORAGE_KEY) === '1'; } catch { return false; }
}
function saveSfxPref(on) {
  try { localStorage.setItem(STORAGE_KEY, on ? '1' : '0'); } catch { /* 忽略写入失败 */ }
}

// 一段带指数包络的合成音（正弦 / 三角波）
function blip(ctx, { type = 'sine', from, to, at = 0, dur, peak, attack = 0.012 }) {
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + attack + dur + 0.05);
}

// 一段带通扫频的气流声（流星拖尾 / 心雨微风）
function whoosh(ctx, { from = 3200, to = 900, at = 0, dur = 0.5, peak = 0.02, q = 1.2 }) {
  const t0 = ctx.currentTime + at;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(80, to), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + dur * 0.22);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

const SOUNDS = {
  // 流星划过：由高到低一声轻滑 + 细气流
  meteor(ctx) {
    blip(ctx, { from: 1760, to: 620, dur: 0.42, peak: 0.03, attack: 0.03 });
    whoosh(ctx, { from: 3600, to: 1000, dur: 0.5, peak: 0.022 });
  },
  // 点亮：两声清脆小铃
  lit(ctx) {
    blip(ctx, { from: 1318.5, dur: 0.5, peak: 0.045, attack: 0.008 });
    blip(ctx, { from: 1975.5, at: 0.07, dur: 0.42, peak: 0.022, attack: 0.008 });
  },
  // 心雨：三音上行暖音 + 一点星屑
  heart(ctx) {
    blip(ctx, { type: 'triangle', from: 523.25, dur: 1.0, peak: 0.032, attack: 0.08 });
    blip(ctx, { type: 'triangle', from: 659.25, at: 0.09, dur: 1.0, peak: 0.03, attack: 0.08 });
    blip(ctx, { type: 'triangle', from: 783.99, at: 0.18, dur: 1.05, peak: 0.028, attack: 0.08 });
    blip(ctx, { from: 1567.98, at: 0.22, dur: 0.6, peak: 0.012, attack: 0.03 });
    whoosh(ctx, { from: 2400, to: 700, at: 0.02, dur: 1.1, peak: 0.012, q: 0.8 });
  },
};

export function createSfx({ ensure, get }) {
  let enabled = loadSfxPref();
  let lastPlayed = 0; // 避免同一个音效在极短间隔内叠在一起

  function play(kind) {
    if (!enabled || !SOUNDS[kind]) return;
    const now = Date.now();
    if (now - lastPlayed < 120) return;
    lastPlayed = now;
    const ctx = get();
    if (ctx && ctx.state === 'running') { SOUNDS[kind](ctx); return; }
    Promise.resolve(ensure()).then((ok) => {
      const c = get();
      if (ok && c && c.state === 'running') SOUNDS[kind](c);
    }).catch(() => { /* 无音频环境时静默跳过 */ });
  }

  return {
    play,
    isEnabled: () => enabled,
    setEnabled(on) {
      enabled = !!on;
      saveSfxPref(enabled);
    },
  };
}
