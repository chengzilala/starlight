// 星河圣诞树 · 离线音乐引擎（新增模块）
// 默认曲目：贝多芬《欢乐颂》钢琴版（第九交响曲主题，公有领域旋律；
//   参照 Wendy Anderson 钢琴版的长度与气质做了约 1 分 45 秒的钢琴独奏编曲：
//   前奏 4 小节 → 主题 16 小节 → 主题加花 16 小节 → 尾声 4 小节，纯 Web Audio 合成，不依赖外部音频文件）
// 备选曲目：八音盒、坂本龙一《圣诞快乐，劳伦斯先生》钢琴选段（Bb 小调 12/8）。
// 播放时按拍点输出节奏事件，供场景做全画面律动互动。

const SEMITONE = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
};
function freqOf(name) {
  const m = /^([A-G](?:#|b)?)(\d)$/.exec(name);
  if (!m || SEMITONE[m[1]] === undefined) return 440;
  const midi = 12 * (Number(m[2]) + 1) + SEMITONE[m[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export const SONGS = {
  ode: { id: 'ode', name: '欢乐颂（钢琴版）', sub: '贝多芬《第九交响曲》钢琴版' },
  box: { id: 'box', name: '八音盒', sub: '星河八音盒' },
  merry: { id: 'merry', name: '圣诞快乐，劳伦斯先生', sub: '坂本龙一 · 钢琴版' },
};
export const DEFAULT_SONG = 'ode';

// 《欢乐颂》钢琴版：40 小节 ≈ 1 分 45 秒（C 大调 4/4，BPM 92）
const ODE_BPM = 92;
const ODE_BEAT = 60 / ODE_BPM;
const ODE_BARS = [
  { bass: 'C3', melody: [['E4', 1], ['E4', 1], ['F4', 1], ['G4', 1]] },
  { bass: 'G2', melody: [['G4', 1], ['F4', 1], ['E4', 1], ['D4', 1]] },
  { bass: 'C3', melody: [['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1]] },
  { bass: 'G2', melody: [['E4', 1.5], ['D4', 0.5], ['D4', 2]] },
  { bass: 'C3', melody: [['E4', 1], ['E4', 1], ['F4', 1], ['G4', 1]] },
  { bass: 'G2', melody: [['G4', 1], ['F4', 1], ['E4', 1], ['D4', 1]] },
  { bass: 'C3', melody: [['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1]] },
  { bass: 'G2', melody: [['D4', 1.5], ['C4', 0.5], ['C4', 2]] },
  { bass: 'G2', melody: [['D4', 1], ['D4', 1], ['E4', 1], ['C4', 1]] },
  { bass: 'C3', melody: [['D4', 1], ['E4', 0.5], ['F4', 0.5], ['E4', 1], ['C4', 1]] },
  { bass: 'G2', melody: [['D4', 1], ['E4', 0.5], ['F4', 0.5], ['E4', 1], ['D4', 1]] },
  { bass: 'C3', melody: [['C4', 1], ['D4', 1], ['G3', 2]] },
  { bass: 'C3', melody: [['E4', 1], ['E4', 1], ['F4', 1], ['G4', 1]] },
  { bass: 'G2', melody: [['G4', 1], ['F4', 1], ['E4', 1], ['D4', 1]] },
  { bass: 'C3', melody: [['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1]] },
  { bass: 'C3', melody: [['D4', 1.5], ['C4', 0.5], ['C4', 2]] },
];

// 钢琴版编曲段落：前奏 4 小节（分解和弦）→ 主题 16 小节 → 主题加花 16 小节 → 尾声 4 小节
// 每段：{ bass, melody?, lift }；lift 控制力度与拍点强度（前奏轻、第二遍主题更饱满）
const ODE_INTRO = [
  { bass: 'C3' }, { bass: 'G2' }, { bass: 'F3' }, { bass: 'G2' },
];
const ODE_CODA = [
  { bass: 'C3', melody: [['E4', 1], ['E4', 1], ['F4', 1], ['G4', 1]] },
  { bass: 'F3', melody: [['G4', 1], ['F4', 1], ['E4', 1], ['D4', 1]] },
  { bass: 'G2', melody: [['C4', 1], ['D4', 1], ['G3', 2]] },
  { bass: 'C3', melody: [['E4', 1.5], ['D4', 0.5], ['C4', 2]] },
];
const ODE_SECTIONS = [
  { bars: ODE_INTRO, lift: 0.72, octave: false, intro: true },
  { bars: ODE_BARS, lift: 1.0, octave: false },
  { bars: ODE_BARS.map((b) => ({ bass: b.bass, melody: b.melody.map(([n, d]) => [n, d]) })), lift: 1.14, octave: true },
  { bars: ODE_CODA, lift: 0.96, octave: true, coda: true },
];
const ODE_TOTAL_BARS = ODE_SECTIONS.reduce((n, s) => n + s.bars.length, 0);

// 《圣诞快乐，劳伦斯先生》（坂本龙一，1983）钢琴版选段：
// Bb 小调 12/8，BPM 68（附点四分音符 = 1 拍，每小节 4 拍）。
// 音符数据按小节存放：a = 右手（高音琶音 / 主旋律），b = 左手（低音与和弦）；
// 每项为 [起始八分音符步, 持续步数, 音名（+ 连接和弦音）]，来源为 CC0 扒谱（honey_piano / vivace-music）
const MERRY_BEAT = 60 / 68;
const MERRY_STEP = MERRY_BEAT / 3;
const MERRY_BARS = {
  1: { a: [[0,1,"F6"],[1,1,"Eb6"],[2,1,"F6"],[3,1,"Bb6"],[4,1,"F6"],[5,1,"Eb6"],[6,1,"F6"],[7,1,"Eb6"],[8,1,"F6"],[9,1,"Bb6"],[10,1,"F6"],[11,1,"Eb6"]], b: [[0,12,"Gb5+Ab5+Db6"]] },
  2: { a: [[0,1,"F6"],[1,1,"Eb6"],[2,1,"F6"],[3,1,"Ab6"],[4,1,"F6"],[5,1,"Eb6"],[6,1,"F6"],[7,1,"Eb6"],[8,1,"F6"],[9,1,"Ab6"],[10,1,"F6"],[11,1,"Eb6"]], b: [[0,12,"Gb5+Ab5+Bb5+C6"]] },
  3: { a: [[0,1,"Eb6"],[1,1,"Db6"],[2,1,"Eb6"],[3,1,"Ab6"],[4,1,"Eb6"],[5,1,"Db6"],[6,1,"Eb6"],[7,1,"Db6"],[8,1,"Eb6"],[9,1,"Ab6"],[10,1,"Eb6"],[11,1,"Db6"]], b: [[0,12,"F5+Ab5+Bb5+C6"]] },
  4: { a: [[0,1,"Eb6"],[1,1,"Db6"],[2,1,"Eb6"],[3,1,"Ab6"],[4,1,"Eb6"],[5,1,"Db6"],[6,1,"C6"],[7,1,"Bb5"],[8,1,"C6"],[9,1,"F6"],[10,1,"C6"],[11,1,"Bb5"]], b: [[0,6,"Bb4+F5+Ab5"],[6,6,"Ab4+C5+Db5+F5"]] },
  5: { a: [[0,1,"F6"],[1,1,"Eb6"],[2,1,"F6"],[3,1,"Bb6"],[4,1,"F6"],[5,1,"Eb6"],[6,1,"F6"],[7,1,"Eb6"],[8,1,"F6"],[9,1,"Bb6"],[10,1,"F6"],[11,1,"Eb6"]], b: [[0,12,"Gb5+Ab5+Db6"]] },
  6: { a: [[0,1,"F6"],[1,1,"Eb6"],[2,1,"F6"],[3,1,"Ab6"],[4,1,"F6"],[5,1,"Eb6"],[6,1,"F6"],[7,1,"Eb6"],[8,1,"F6"],[9,1,"Ab6"],[10,1,"F6"],[11,1,"Eb6"]], b: [[0,12,"Gb5+Ab5+Bb5+C6"]] },
  7: { a: [[0,1,"Eb6"],[1,1,"Db6"],[2,1,"Eb6"],[3,1,"C7"],[4,1,"Eb6"],[5,1,"Db6"],[6,1,"Ab6"],[7,1,"Eb6"],[8,1,"Db6"],[9,1,"C7"],[10,1,"Eb6"],[11,1,"Db6"]], b: [[0,12,"F5+Ab5+Bb5+C6"]] },
  8: { a: [[0,1,"Eb6"],[1,1,"Db6"],[2,1,"Eb6"],[3,1,"C7"],[4,1,"Eb6"],[5,1,"Db6"],[6,1,"Ab6"],[7,1,"Eb6"],[8,1,"Db6"],[9,1,"C7"],[10,1,"Eb6"],[11,1,"Db6"]], b: [[0,12,"Bb4+F5+Ab5"]] },
  17: { a: [[0,1,"Bb3+Eb4"],[1,1,"F4"],[2,1,"Eb4"],[3,1,"Bb3"],[4,4,"Eb4"]], b: [[0,8,"Gb2+Db3"]] },
  18: { a: [[0,2,"Eb4"],[2,1,"Eb4"],[3,1,"F4"],[4,1,"Eb4"],[5,1,"F4"],[6,1,"Ab4"],[7,1,"F4"],[8,8,"Bb3"]], b: [[0,8,"Ab2+Gb3"]] },
  19: { a: [[0,1,"Eb4"],[1,1,"F4"],[2,1,"Eb4"],[3,1,"Bb3"],[4,4,"Db4"]], b: [[0,2,"Bb2"],[2,2,"F3"],[4,4,"Ab3"]] },
  20: { a: [[2,2,"Db4+F4+Db5"],[4,1,"C4+F4+C5"],[5,1,"Ab4"],[6,2,"C4+F4"]], b: [[0,2,"Bb2"],[2,2,"Bb3"],[4,2,"Ab3"],[6,2,"Ab2+F3"]] },
  21: { a: [[0,1,"Bb3+Eb4"],[1,1,"F4"],[2,1,"Eb4"],[3,1,"Bb3"],[4,4,"Eb4"]], b: [[0,8,"Gb2+Db3"]] },
  22: { a: [[0,2,"Eb4"],[2,1,"Eb4"],[3,1,"F4"],[4,1,"Eb4"],[5,1,"F4"],[6,1,"Ab4"],[7,1,"F4"],[8,8,"Bb3"]], b: [[0,8,"Ab2+Gb3"]] },
  23: { a: [[0,1,"Eb4"],[1,1,"F4"],[2,1,"Eb4"],[3,1,"Db4"],[4,4,"Bb3"]], b: [[0,2,"Bb2"],[2,2,"F3"],[4,2,"Db3+Ab3"]] },
  24: { a: [[0,4,"Bb3"],[4,4,"F3"]], b: [[0,2,"Bb2"],[4,4,"Ab2+C3+Eb3"]] },
  25: { a: [[0,1,"Bb4+Eb5"],[1,1,"C5+F5"],[2,1,"Bb4+Eb5"],[3,1,"Bb4"],[4,4,"F4+Bb4+Eb5"]], b: [[0,2,"Gb2"],[2,2,"Db3"],[4,4,"Bb3"]] },
  26: { a: [[0,2,"F4+Bb4+Eb5"],[2,1,"Bb4+Eb5"],[3,1,"C5+F5"],[4,1,"Bb4+Eb5"],[5,1,"C5+F5"],[6,1,"Eb5+Ab5"],[7,1,"C5+F5"]], b: [[0,2,"Ab2+Eb3"],[2,2,"F3"],[4,4,"C4"]] },
  27: { a: [[0,1,"Bb4+Eb5"],[1,1,"C5+F5"],[2,1,"Bb4+Eb5"],[3,1,"F4+Bb4"],[4,4,"Ab4+Db5"]], b: [[0,2,"Bb2"],[2,2,"F3"],[4,4,"Db4"]] },
  28: { a: [[2,2,"Db5+F5+Db6"],[4,1,"C5+F5+C6"],[5,1,"Ab5"],[6,2,"C5+F5"]], b: [[0,2,"Bb2"],[2,2,"Bb3+F4"],[4,2,"Ab3"],[6,2,"Ab2+F3"]] },
  29: { a: [[0,1,"Bb4+Eb5"],[1,1,"C5+F5"],[2,1,"Bb4+Eb5"],[3,1,"Bb4"],[4,4,"F4+Bb4+Eb5"]], b: [[0,2,"Gb2"],[2,2,"Db3"],[4,4,"Bb3"]] },
  30: { a: [[0,2,"F4+Bb4+Eb5"],[2,1,"Bb4+Eb5"],[3,1,"C5+F5"],[4,1,"Bb4+Eb5"],[5,1,"C5+F5"],[6,1,"Eb5+Ab5"],[7,1,"C5+F5"]], b: [[0,2,"Ab2+Eb3"],[2,2,"F3"],[4,4,"C4"]] },
  31: { a: [[0,1,"Bb4+Eb5"],[1,1,"C5+F5"],[2,1,"Bb4+Eb5"],[3,1,"Ab4+Db5"],[4,4,"F4+Bb4"]], b: [[0,2,"Bb2"],[2,2,"F3"],[4,4,"Ab3+Db4"]] },
  32: { a: [[0,1,"F4+Bb4"],[4,2,"C4"],[6,2,"Db4"]], b: [[0,1,"Ab3+Db4"],[1,3,"Bb2"],[4,2,"C3"],[6,2,"Db3"]] },
  end: { a: [[0,12,"Bb3+F4+Bb4+Db5+F5"]], b: [[0,12,"Bb2+F3"]] },
};
// 编排：前奏 1-8 → 主题 17-24 → 高八度变奏 25-32 → 前奏再现 1-4 → 主题再现 17-24 → 收束和弦
const MERRY_SEQUENCE = [1, 2, 3, 4, 5, 6, 7, 8, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 1, 2, 3, 4, 17, 18, 19, 20, 21, 22, 23, 24, 'end'];
const MERRY_SECTIONS = [
  { from: 0, to: 8, lift: 0.82, intro: true },
  { from: 8, to: 16, lift: 1.0 },
  { from: 16, to: 24, lift: 1.12, octave: true },
  { from: 24, to: 28, lift: 0.74, intro: true },
  { from: 28, to: 36, lift: 1.08, octave: true },
  { from: 36, to: 37, lift: 0.95, final: true },
];
const MERRY_TOTAL_BARS = MERRY_SEQUENCE.length;

// 由低音根音推出大三和弦（根 / 三 / 五），用于左手分解和弦
function chordOf(bassName) {
  const root = freqOf(bassName);
  return { root, third: root * 1.259921, fifth: root * 1.498307 };
}

// 八音盒原旋律（[主音Hz, 低音Hz]）
const BOX_NOTES = [
  [523.25, 261.63], [659.25, 0], [783.99, 329.63], [659.25, 0],
  [880.0, 349.23], [783.99, 0], [659.25, 329.63], [587.33, 293.66],
  [523.25, 261.63], [587.33, 0], [659.25, 329.63], [783.99, 0],
  [1046.5, 392.0], [880.0, 0], [783.99, 329.63], [659.25, 261.63],
];
const BOX_STEP = 0.56;

export function createMusicEngine({ ensureContext, getContext, onBeat }) {
  let startSeq = 0; // 每次播放 / 停止请求递增；旧的异步请求自动作废，保证同一时刻只有一首在放
  let playingSong = null;
  let master = null;
  let timer = null;
  let recDest = null; // 短视频录制用的音轨输出（MediaStreamAudioDestinationNode）
  const activeOscs = new Set();
  let beatQueue = [];
  let nextBarTime = 0;
  let barIndex = 0;
  let nextBoxTime = 0;
  let boxIndex = 0;

  function trackOsc(osc) {
    activeOscs.add(osc);
    osc.onended = () => activeOscs.delete(osc);
  }

  // 带柔和起音/衰减的单音合成（全部走 master，停止时可整体静音）
  function tone(ctx, freq, { vol = 0.07, dur = 0.8, type = 'sine', when = 0, attack = 0.03 } = {}) {
    if (!master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t = Math.max(when, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
    trackOsc(osc);
  }

  // 钢琴音色：多泛音叠加 + 高次泛音衰减更快（敲下的瞬间亮、随后转暖），带轻微非谐性
  const PIANO_PARTIALS = [1, 0.46, 0.24, 0.11, 0.06];
  function pianoNote(ctx, freq, when, { vol = 0.085, dur = 1.2 } = {}) {
    if (!master) return;
    const t = Math.max(when, ctx.currentTime);
    PIANO_PARTIALS.forEach((amp, i) => {
      const h = i + 1;
      if (freq * h > 4200) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq * h * (1 + 0.0004 * h * h);
      const pDur = Math.max(0.18, dur / (1 + i * 0.62));
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * amp), t + 0.007 + i * 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + pDur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + pDur + 0.05);
      trackOsc(osc);
    });
  }

  // 左手：低音根音 + 分解和弦（八分音符琶音），像钢琴一样铺在旋律下面
  function scheduleLeftHand(ctx, when, bassName, lift) {
    const beat = ODE_BEAT;
    const { root, third, fifth } = chordOf(bassName);
    pianoNote(ctx, root, when, { vol: 0.075 * lift, dur: beat * 4 * 0.95 });
    const pattern = [fifth, root * 2, third * 2, fifth * 2, root * 2, third * 2, fifth * 2];
    pattern.forEach((f, i) => {
      const accent = i === 0 || i === 4 ? 1 : 0.72;
      pianoNote(ctx, f, when + (0.5 + i * 0.5) * beat, {
        vol: 0.03 * lift * accent,
        dur: beat * 1.5,
      });
    });
  }

  function scheduleOdeBar(ctx, when, index) {
    // 按段落定位当前小节：前奏 / 主题 / 主题加花 / 尾声
    let local = index % ODE_TOTAL_BARS;
    let section = ODE_SECTIONS[0];
    let pos = 0;
    for (const s of ODE_SECTIONS) {
      if (local < s.bars.length) { section = s; pos = local; break; }
      local -= s.bars.length;
    }
    const bar = section.bars[pos];
    const beat = ODE_BEAT;
    const lift = section.lift;

    scheduleLeftHand(ctx, when, bar.bass, lift);

    if (bar.melody) {
      let offset = 0;
      for (const [note, beats] of bar.melody) {
        const freq = freqOf(note);
        const dur = Math.max(0.45, beats * beat * 1.55);
        pianoNote(ctx, freq, when + offset * beat, { vol: 0.088 * lift, dur });
        if (section.octave) pianoNote(ctx, freq * 2, when + offset * beat, { vol: 0.035 * lift, dur: dur * 0.8 });
        if (section.coda && offset === 0) pianoNote(ctx, freq + 2.2, when + offset * beat, { vol: 0.02 * lift, dur }); // 极轻失谐，增厚收尾
        offset += beats;
      }
    }

    // 拍点事件：强拍 / 次强拍 / 弱拍 / 四小节乐句起点（前奏只给轻拍，不触发烟花）
    for (let b = 0; b < 4; b++) {
      if (section.intro) {
        if (b !== 0 && b !== 2) continue;
        beatQueue.push({
          time: when + b * beat,
          strength: 0.42,
          kind: b === 0 ? 'bar' : 'beat',
          energy: { bass: 0.55, mid: 0.55, treble: 0.6 },
        });
        continue;
      }
      const isPhrase = b === 0 && pos % 4 === 0;
      const strength = (b === 0 ? (isPhrase ? 1.3 : 1.0) : (b === 2 ? 0.82 : 0.58)) * Math.min(1.15, lift);
      beatQueue.push({
        time: when + b * beat,
        strength,
        kind: isPhrase ? 'phrase' : (b === 0 ? 'bar' : 'beat'),
        energy: b === 0
          ? { bass: 1.0 * lift, mid: 0.88 * lift, treble: 0.92 * lift }
          : b === 2 ? { bass: 0.72 * lift, mid: 0.82 * lift, treble: 0.86 * lift }
            : { bass: 0.38 * lift, mid: 0.68 * lift, treble: 0.74 * lift },
      });
    }
  }

  function merrySectionAt(index) {
    const local = index % MERRY_TOTAL_BARS;
    const sec = MERRY_SECTIONS.find((s) => local >= s.from && local < s.to) || MERRY_SECTIONS[0];
    return { sec, pos: local - sec.from };
  }

  function scheduleMerryVoice(ctx, when, events, { lift, octave, isBass }) {
    for (const [step, len, notes] of events) {
      const names = notes.split('+');
      const isChord = names.length > 1;
      const t = when + step * MERRY_STEP;
      const dur = Math.min(4.0, Math.max(0.35, len * MERRY_STEP * 2.4));
      names.forEach((nm, k) => {
        const freq = freqOf(nm);
        // 单音（主旋律 / 低音根音）更突出，和弦内音轻一些
        const base = isBass ? (isChord ? 0.036 : 0.058) : (isChord ? 0.038 : 0.07);
        const vol = base * lift * (isChord ? (k === 0 ? 1.0 : 0.8) : 1.0);
        pianoNote(ctx, freq, t, { vol, dur });
        if (octave && !isBass) pianoNote(ctx, freq * 2, t, { vol: vol * 0.28, dur: dur * 0.8 });
      });
    }
  }

  function scheduleMerryBar(ctx, when, index) {
    const { sec, pos } = merrySectionAt(index);
    const barKey = MERRY_SEQUENCE[index % MERRY_TOTAL_BARS];
    const bar = MERRY_BARS[barKey];
    const { lift, intro, octave, final } = sec;

    scheduleMerryVoice(ctx, when, bar.a, { lift, octave, isBass: false });
    scheduleMerryVoice(ctx, when, bar.b, { lift, octave: false, isBass: true });

    // 拍点：12/8 每小节四个附点四分音符拍（0/3/6/9 步）
    if (final) {
      beatQueue.push({ time: when, strength: 1.15, kind: 'phrase', energy: { bass: 0.95, mid: 0.9, treble: 0.95 } });
      return;
    }
    for (let b = 0; b < 4; b++) {
      const t = when + b * MERRY_BEAT;
      if (intro) {
        if (b !== 0 && b !== 2) continue;
        beatQueue.push({
          time: t,
          strength: 0.42,
          kind: b === 0 ? 'bar' : 'beat',
          energy: { bass: 0.55, mid: 0.6, treble: 0.78 },
        });
        continue;
      }
      const isPhrase = b === 0 && pos % 4 === 0;
      const strength = (b === 0 ? (isPhrase ? 1.28 : 0.98) : (b === 2 ? 0.82 : 0.58)) * Math.min(1.15, lift);
      beatQueue.push({
        time: t,
        strength,
        kind: isPhrase ? 'phrase' : (b === 0 ? 'bar' : 'beat'),
        energy: b === 0
          ? { bass: 0.95 * lift, mid: 0.88 * lift, treble: 0.92 * lift }
          : b === 2 ? { bass: 0.68 * lift, mid: 0.82 * lift, treble: 0.88 * lift }
            : { bass: 0.35 * lift, mid: 0.66 * lift, treble: 0.76 * lift },
      });
    }
  }

  function scheduleBoxStep(ctx, when, idx) {
    const [mel, bass] = BOX_NOTES[idx % BOX_NOTES.length];
    const dur = Math.max(BOX_STEP * 1.45, 0.75);
    tone(ctx, mel, { vol: 0.075, dur, type: 'sine', when, attack: 0.02 });
    tone(ctx, mel * 2, { vol: 0.018, dur: dur * 0.6, type: 'triangle', when, attack: 0.012 });
    const hasBass = bass > 0;
    if (hasBass) tone(ctx, bass, { vol: 0.06, dur: dur * 1.2, type: 'sine', when, attack: 0.04 });
    beatQueue.push({
      time: when,
      strength: hasBass ? 0.95 : 0.58,
      kind: hasBass ? 'bar' : 'beat',
      energy: hasBass
        ? { bass: 1.0, mid: 0.86, treble: 0.94 }
        : { bass: 0.45, mid: 0.84, treble: 0.92 },
    });
  }

  function tick() {
    const ctx = getContext();
    if (!ctx || !master || !playingSong) return;
    const now = ctx.currentTime;
    if (playingSong === 'ode' || playingSong === 'merry') {
      if (nextBarTime < now - 0.5) {
        // 后台标签页回来时跳过落后的时间，不一次性补放
        nextBarTime = now + 0.08;
        barIndex = 0;
        beatQueue = beatQueue.filter((e) => e.time > now);
      }
      const barLen = (playingSong === 'merry' ? MERRY_BEAT : ODE_BEAT) * 4;
      while (nextBarTime < now + 0.35) {
        if (playingSong === 'merry') scheduleMerryBar(ctx, nextBarTime, barIndex++);
        else scheduleOdeBar(ctx, nextBarTime, barIndex++);
        nextBarTime += barLen;
      }
    } else if (playingSong === 'box') {
      if (nextBoxTime < now - 0.5) { nextBoxTime = now + 0.08; boxIndex = 0; }
      while (nextBoxTime < now + 0.3) {
        scheduleBoxStep(ctx, nextBoxTime, boxIndex++);
        nextBoxTime += BOX_STEP;
      }
    }
  }

  // 录制音轨：把 master 同时接到 MediaStreamDestination，返回可供 MediaRecorder 使用的音频轨
  function attachRecorder() {
    const ctx = getContext();
    if (!ctx || !master) return [];
    detachRecorder();
    try {
      recDest = ctx.createMediaStreamDestination();
      master.connect(recDest);
      return recDest.stream.getAudioTracks();
    } catch {
      recDest = null;
      return [];
    }
  }

  function detachRecorder() {
    if (!recDest) return;
    try { master?.disconnect(recDest); } catch { /* 已断开忽略 */ }
    try { recDest.stream.getTracks().forEach((t) => t.stop()); } catch { /* 已停止忽略 */ }
    recDest = null;
  }

  function teardown() {
    clearInterval(timer);
    timer = null;
    beatQueue = [];
    for (const osc of activeOscs) {
      try { osc.stop(); } catch { /* 已停止的振荡器忽略 */ }
    }
    activeOscs.clear();
    detachRecorder();
    if (master) {
      try { master.disconnect(); } catch { /* 已断开忽略 */ }
      master = null;
    }
    playingSong = null;
  }

  async function start(songId, { waitMs = 0 } = {}) {
    const seq = ++startSeq;
    teardown(); // 先停掉正在放的旧曲：等音频解锁的这段时间也不能让旧曲继续响
    const running = await ensureContext(waitMs);
    if (seq !== startSeq) return false; // 等待期间又有新的切歌 / 停歌请求，交给最新那次处理
    if (!running) return false;
    const ctx = getContext();
    if (!ctx) return false;
    playingSong = SONGS[songId] ? songId : DEFAULT_SONG;
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    const now = ctx.currentTime;
    if (playingSong === 'ode' || playingSong === 'merry') { barIndex = 0; nextBarTime = now + 0.12; }
    else { boxIndex = 0; nextBoxTime = now + 0.1; }
    tick();
    timer = setInterval(tick, 40);
    return true;
  }

  function update() {
    const ctx = getContext();
    if (!ctx || !playingSong) return;
    const now = ctx.currentTime;
    while (beatQueue.length && beatQueue[0].time <= now + 0.008) {
      const ev = beatQueue.shift();
      if (now - ev.time < 0.3) onBeat?.(ev);
    }
  }

  function stop() {
    startSeq++; // 让尚未完成的 start 请求作废
    teardown();
  }

  return {
    start,
    stop,
    update,
    attachRecorder,
    detachRecorder,
    getSong: () => playingSong,
    isPlaying: () => !!playingSong,
  };
}
