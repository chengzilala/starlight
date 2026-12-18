// 星河圣诞树 · 分享短视频（新增模块）
// 纯前端合成 9:16 竖屏短片：把 3D 场景画面 + 当前人格题字 / 名字 / 祝福 / 署名画到 1080×1920 画布，
// 用 canvas.captureStream + MediaRecorder 录制（优先 MP4，回退 WebM），配乐由 Web Audio 一并录进音轨。
// 定制化：名字 = 顶部「送给 {name} 的星河圣诞树」+ 底部署名「为 {name} 而作」；祝福语可改；主题 / 题字 / 格言跟随当前 MBTI 人格。

const W = 1080;
const H = 1920;
const FPS = 30;

export const VIDEO_TOTAL = 21; // 短视频脚本总时长（秒）

// 短视频脚本：复用自动巡演同一套场景能力，压成一条约 21 秒、适合竖屏传播的短片
const TIMELINE = [
  { at: 0, run: (app) => app.replayIntro() },
  { at: 8.0, run: (app) => app.triggerDiamondRain() },
  { at: 11.5, run: (app) => app.triggerAuroraRise() },
  { at: 12.0, run: (app) => app.spawnFirework() },
  { at: 12.35, run: (app) => app.spawnFirework() },
  { at: 12.75, run: (app) => app.spawnFirework() },
  { at: 15.0, run: (app) => app.triggerHeart() },
  { at: 17.5, run: (app) => app.launchWishStar() },
  { at: 19.0, run: (app) => app.spawnFirework() },
  { at: 19.4, run: (app) => app.spawnFirework() },
];

const MIME_WITH_AUDIO = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];
const MIME_NO_AUDIO = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm',
];

function pickMime(hasAudio) {
  const list = hasAudio ? MIME_WITH_AUDIO : MIME_NO_AUDIO;
  for (const m of list) {
    if (window.MediaRecorder?.isTypeSupported?.(m)) return m;
  }
  return '';
}

function hexToRgba(hex, alpha) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return `rgba(255, 255, 255, ${alpha})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

const FONT_TEXT = '"Xinghe Latin", "Xinghe Display", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const FONT_DISPLAY = '"Xinghe Latin", "Xinghe Display", "Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif';
const FONT_SCRIPT = '"Kaiti SC", "STKaiti", "KaiTi", "Xinghe Display", "Songti SC", serif';

// 固定种子的星点，让竖屏留白处有细碎星光（逐帧闪烁）
function makeStars(count) {
  let seed = 20261217;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, () => ({
    x: rand() * W, y: rand() * H, r: 0.8 + rand() * 2.1,
    a: 0.16 + rand() * 0.5, sp: 0.4 + rand() * 1.7, ph: rand() * Math.PI * 2,
  }));
}

function drawStars(ctx, stars, color, t) {
  ctx.fillStyle = color;
  for (const s of stars) {
    ctx.globalAlpha = s.a * (0.55 + 0.45 * Math.sin(t * s.sp + s.ph));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// 沿圆弧排布的弧形题字（与首页顶部弧形标题呼应）；字多（如「Dear，名字」）时自动缩小字号
function drawArcTitle(ctx, text, cx, baseY, accent) {
  const str = String(text || '').trim() || '满目星河';
  const chars = Array.from(str);
  const R = 520;
  const gap = 10;
  const MAX_TOTAL = 760;
  ctx.save();
  let fontSize = 94;
  const measure = () => {
    ctx.font = `400 ${fontSize}px ${FONT_DISPLAY}`;
    const widths = chars.map((c) => ctx.measureText(c).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
    return { widths, total };
  };
  let { widths, total } = measure();
  while (total > MAX_TOTAL && fontSize > 36) {
    fontSize -= 4;
    ({ widths, total } = measure());
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let acc = -total / 2;
  ctx.fillStyle = '#fbf8ff';
  ctx.shadowColor = accent;
  ctx.shadowBlur = 32;
  const cy = baseY + R;
  chars.forEach((ch, i) => {
    const theta = (acc + widths[i] / 2) / R;
    acc += widths[i] + gap;
    ctx.save();
    ctx.translate(cx + R * Math.sin(theta), cy - R * Math.cos(theta));
    ctx.rotate(theta);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  });
  ctx.restore();
}

// 中文按宽度换行（最多 maxLines 行，超出用省略号收尾）
function wrapLines(ctx, text, maxWidth, maxLines) {
  const chars = Array.from(String(text || '').trim());
  if (!chars.length) return [];
  const lines = [];
  let line = '';
  for (const ch of chars) {
    if (line && ctx.measureText(line + ch).width > maxWidth) {
      lines.push(line);
      line = ch;
      if (lines.length === maxLines) break;
    } else {
      line += ch;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  const consumed = lines.join('').length;
  if (consumed < chars.length && lines.length) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last}…`;
  }
  return lines;
}

// 合成一帧竖屏画面：夜空底 + 星点 + 弧形题字 / 类型 / 名字 + 场景圆角卡 + 祝福 / 日期 / 署名
function drawComposition(ctx, st) {
  const { src, theme, type, name, blessing, t, stars, dateStr } = st;
  const accent = theme.accent || '#b9a2ff';
  const bgTop = theme.bgTop || '#050318';
  const bgMid = theme.bgMid || '#1b1046';
  const bgBot = theme.bgBot || '#03020c';
  const seaCrest = theme.seaCrest || '#f1e8ff';

  // 1. 夜空底 + 顶部主题色柔光 + 闪烁星点
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, bgTop);
  bg.addColorStop(0.55, bgMid);
  bg.addColorStop(1, bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 270, 0, W / 2, 270, 560);
  glow.addColorStop(0, hexToRgba(accent, 0.24));
  glow.addColorStop(1, hexToRgba(accent, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 900);
  drawStars(ctx, stars, seaCrest, t);

  // 2. 顶部标题区（0.7 秒内渐显）
  ctx.save();
  ctx.globalAlpha = Math.min(1, t / 0.7);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `500 26px ${FONT_TEXT}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.fillText('✦  Merry Christmas · 圣诞快乐  ✦', W / 2, 106);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  drawArcTitle(ctx, name ? `Dear，${name}` : type.arc, W / 2, 292, accent);

  ctx.font = `500 28px ${FONT_TEXT}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.74)';
  const metaLine = type.code
    ? `${type.code} ${type.name} · ${type.en} · 每颗星是一份星语`
    : '星河圣诞树 · 星河成树 · 每颗星是一份星语';
  ctx.fillText(metaLine, W / 2, 380);

  if (name) {
    const text = `✦ 送给 ${name} 的星河圣诞树 ✦`;
    ctx.font = `400 36px ${FONT_DISPLAY}`;
    const tw = ctx.measureText(text).width;
    const pw = Math.min(W - 110, tw + 64);
    const ph = 62;
    const px = (W - pw) / 2;
    const py = 420;
    ctx.fillStyle = hexToRgba(accent, 0.14);
    ctx.strokeStyle = hexToRgba(accent, 0.52);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 31);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, W / 2, py + ph / 2 + 1);
  }
  ctx.restore();

  // 3. 中间 3D 场景：圆角玻璃卡（按 cover 居中裁切，保持竖屏构图）
  const cx0 = 64, cy0 = 510, cw = 952, ch = 900, cr = 44;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx0, cy0, cw, ch, cr);
  ctx.clip();
  ctx.fillStyle = bgTop;
  ctx.fillRect(cx0, cy0, cw, ch);
  if (src && src.width && src.height) {
    const scale = Math.max(cw / src.width, ch / src.height);
    const sw = cw / scale;
    const sh = ch / scale;
    const sx = (src.width - sw) / 2;
    const sy = (src.height - sh) / 2;
    try {
      ctx.drawImage(src, sx, sy, sw, sh, cx0, cy0, cw, ch);
    } catch { /* 读取失败时保留纯色底，不中断录制 */ }
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = hexToRgba(accent, 0.5);
  ctx.lineWidth = 3;
  ctx.shadowColor = hexToRgba(accent, 0.55);
  ctx.shadowBlur = 28;
  ctx.beginPath();
  ctx.roundRect(cx0, cy0, cw, ch, cr);
  ctx.stroke();
  ctx.restore();

  // 4. 一句话祝福（最多 2 行）
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `400 44px ${FONT_SCRIPT}`;
  const lines = wrapLines(ctx, blessing, W - 190, 2);
  ctx.fillStyle = 'rgba(250, 248, 255, 0.95)';
  const bStart = 1532 - (lines.length - 1) * 34;
  lines.forEach((line, i) => ctx.fillText(line, W / 2, bStart + i * 68));
  ctx.restore();

  // 5. 底部日期、署名与网址
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = `400 28px ${FONT_TEXT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.fillText(dateStr, 96, 1786);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(252, 250, 255, 0.9)';
  const brand = name
    ? `i雅俗共赏 · 为 ${name} 而作`
    : (type.code ? `i雅俗共赏 · ${type.code} 星图` : 'i雅俗共赏 · 星河成树');
  ctx.fillText(brand, W - 96, 1786);
  ctx.textAlign = 'center';
  ctx.font = `400 24px ${FONT_TEXT}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillText('starlight.chesterlee.cn · 星河圣诞树', W / 2, 1866);
  ctx.restore();
}

// 录制器：start() 会自动播放 21 秒短片并同步录制，结束返回 { blob, ext, mime, size, duration }；取消返回 null
export function createVideoRecorder({ app, hooks = {} }) {
  let active = null;

  async function start({ theme, type, name, blessing }) {
    if (active) return null;
    if (!window.MediaRecorder) throw new Error('当前浏览器不支持视频录制，请换用最新版 Chrome / Edge');

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { alpha: false });
    const stars = makeStars(140);
    const dateStr = new Date().toLocaleDateString('zh-CN');
    const state = { src: app.getCanvas(), theme, type, name, blessing, t: 0, stars, dateStr };

    // 音频轨（配乐）由外部提供；拿不到时录无声版
    let audioTracks = [];
    try {
      audioTracks = (await hooks.prepareAudio?.()) || [];
    } catch (err) {
      console.warn('[星河圣诞树] 短视频配乐准备失败，将录制无声视频', err);
      audioTracks = [];
    }

    const stream = canvas.captureStream(FPS);
    audioTracks.forEach((track) => stream.addTrack(track));

    const mime = pickMime(audioTracks.length > 0);
    let recorder = null;
    const order = mime ? [mime] : [];
    for (const m of order) {
      try {
        recorder = new MediaRecorder(stream, { mimeType: m, videoBitsPerSecond: 5_000_000, audioBitsPerSecond: 128_000 });
        break;
      } catch { /* 尝试下一个编码 */ }
    }
    if (!recorder) {
      try {
        recorder = new MediaRecorder(stream);
      } catch (err) {
        stream.getTracks().forEach((t) => t.stop());
        hooks.finishAudio?.();
        throw new Error('当前浏览器无法初始化视频录制');
      }
    }

    const usedMime = (recorder.mimeType || mime || 'video/webm').split(';')[0];
    const ext = usedMime.includes('mp4') ? 'mp4' : 'webm';
    console.info('[星河圣诞树] 短视频开始录制', usedMime, audioTracks.length ? '含配乐' : '无配乐');

    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise((resolve) => { recorder.onstop = resolve; });

    const timers = [];
    let raf = 0;
    let finished = false;
    let startedAt = 0;

    return new Promise((resolve) => {
      const clearTimers = () => { timers.forEach(clearTimeout); timers.length = 0; };

      const finalize = async (cancelled) => {
        if (finished) return;
        finished = true;
        clearTimers();
        cancelAnimationFrame(raf);
        let waiting = false;
        if (recorder.state !== 'inactive') {
          try { recorder.stop(); waiting = true; } catch { /* 已停止忽略 */ }
        }
        if (waiting) await stopped;
        stream.getTracks().forEach((t) => t.stop());
        hooks.finishAudio?.();
        active = null;
        if (cancelled) {
          resolve(null);
          return;
        }
        const blob = new Blob(chunks, { type: usedMime });
        const elapsed = (performance.now() - startedAt) / 1000;
        console.info('[星河圣诞树] 短视频录制完成', ext, `${(blob.size / 1048576).toFixed(1)} MB`, `用时 ${elapsed.toFixed(1)}s`);
        resolve({ blob, ext, mime: usedMime, size: blob.size, duration: VIDEO_TOTAL });
      };

      active = { cancel: () => finalize(true) };

      // 脚本开始：t=0 的动作立即执行，其余按时刻表触发
      const now = performance.now();
      startedAt = now;
      state.t = 0;
      app.renderSync?.();
      drawComposition(ctx, state);
      TIMELINE.forEach((step) => {
        const run = () => { if (!finished) step.run(app); };
        if (step.at <= 0) run();
        else timers.push(setTimeout(run, step.at * 1000));
      });
      timers.push(setTimeout(() => finalize(false), VIDEO_TOTAL * 1000));

      try {
        recorder.start(1000);
      } catch (err) {
        finalize(true);
        return;
      }

      let lastDraw = 0;
      const frame = (ts) => {
        if (finished) return;
        raf = requestAnimationFrame(frame);
        if (ts - lastDraw < 1000 / FPS - 2) return;
        lastDraw = ts;
        state.t = (performance.now() - startedAt) / 1000;
        // 画布未开启 preserveDrawingBuffer：每帧读回前先同步渲染一次 WebGL 画面
        app.renderSync?.();
        drawComposition(ctx, state);
        hooks.onProgress?.(Math.min(state.t, VIDEO_TOTAL), VIDEO_TOTAL);
      };
      raf = requestAnimationFrame(frame);
    });
  }

  function cancel() {
    active?.cancel?.();
  }

  return { start, cancel, isRecording: () => !!active };
}

