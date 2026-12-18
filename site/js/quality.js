// 星河圣诞树 · 画质与分辨率控制器（新增模块）
// 统一管理：设备像素比上限、标准/超清两档、按帧时动态降分辨率、浏览器缩放 / 跨屏 DPR 变化监听

const STORE_KEY = 'xinghe_quality';
const ULTRA_SCALE = 1.35;
const CEILING = { high: 3.2, mid: 2.4, low: 1.6 };

export function createQuality({ tier = 'high', cap = 2 } = {}) {
  const listeners = new Set();
  const uniforms = new Set();
  let mode = 'standard';
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved === 'standard' || saved === 'ultra') mode = saved;
  } catch { /* 隐私模式等读不到 localStorage 时用默认档 */ }

  let dyn = 1;              // 动态分辨率系数（标准 0.7~1 / 超清 1/ULTRA_SCALE~1）
  let acc = 0;              // 帧时累计（ms）
  let frames = 0;           // 累计帧数
  let smoothWindows = 0;    // 连续流畅窗口数（用于缓慢回升）
  let lastSlowDyn = null;   // 上一次降分辨率时的系数（用于判断降分辨率是否真的有效）
  let lastSlowAvg = 0;      // 上一次降分辨率前的平均帧时
  let capLock = 0;          // 识别出「刷新率 / 浏览器限帧」后暂停试探的窗口数
  let dpr = compute();

  function compute() {
    const device = Math.max(1, window.devicePixelRatio || 1);
    const base = Math.min(device, cap);
    const scale = mode === 'ultra' ? ULTRA_SCALE : 1;
    const ceiling = CEILING[tier] || 3;
    return Math.max(1, Math.min(base * scale * dyn, ceiling));
  }

  // 动态降级下限：标准档最低到原生像素的 0.7 倍；超清档最低只降到原生像素 1 倍（不会比标准档更糊）
  function minDyn() {
    return mode === 'ultra' ? Math.round((1 / ULTRA_SCALE) * 1000) / 1000 : 0.7;
  }

  function apply() {
    const next = Math.round(compute() * 100) / 100;
    if (Math.abs(next - dpr) < 0.004) return;
    dpr = next;
    uniforms.forEach((u) => { u.value = dpr; });
    listeners.forEach((fn) => {
      try { fn(dpr); } catch (err) { console.warn('[星河圣诞树] 像素比同步失败', err); }
    });
  }

  // 设备 DPR 变化（浏览器缩放 / 窗口拖到另一块缩放屏）时重新挂 matchMedia 监听
  let mq = null;
  function watchDpr() {
    if (mq) { mq.removeEventListener?.('change', onDprChange); mq = null; }
    const d = window.devicePixelRatio || 1;
    mq = window.matchMedia?.(`(resolution: ${d}dppx)`);
    mq?.addEventListener?.('change', onDprChange);
  }
  function onDprChange() { watchDpr(); apply(); }
  watchDpr();

  return {
    get dpr() { return dpr; },
    get mode() { return mode; },
    get tier() { return tier; },
    get dynamicScale() { return dyn; },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    // 材质把 uniforms.uPixelRatio 对象交给这里，像素比变化时自动跟着改
    register(uniform) { if (!uniform) return; uniforms.add(uniform); uniform.value = dpr; },
    setMode(next) {
      if (next !== 'standard' && next !== 'ultra') return;
      if (next === mode) return;
      mode = next;
      dyn = 1; acc = 0; frames = 0; smoothWindows = 0;
      lastSlowDyn = null; lastSlowAvg = 0; capLock = 0;
      try { localStorage.setItem(STORE_KEY, mode); } catch { /* 忽略写入失败 */ }
      apply();
      // 即使 DPR 数值巧合没变，也要通知一次让 UI / 外部状态同步
      listeners.forEach((fn) => { try { fn(dpr); } catch { /* 忽略 */ } });
    },
    sync() { watchDpr(); apply(); },
    // 帧时监控：连续约 48 帧均值超过 19.5ms（低于约 52fps）就降一档分辨率；
    // 连续 4 个窗口都流畅（<14.5ms）再慢慢回升，避免来回抖动
    reportFrame(dtMs) {
      if (document.hidden || !(dtMs > 0) || dtMs > 250) return;
      acc += dtMs;
      frames++;
      if (frames < 48) return;
      const avg = acc / frames;
      acc = 0;
      frames = 0;
      if (avg > 19.5) {
        smoothWindows = 0;
        const floor = minDyn();
        // 刚降到这一档时如果帧时几乎没改善，说明瓶颈是显示器刷新率 / 浏览器省电限帧（如 30fps 上限），
        // 不是渲染压力：回退这一档并暂停降级试探，避免白白牺牲清晰度
        if (lastSlowDyn !== null && dyn < lastSlowDyn && avg >= lastSlowAvg * 0.93) {
          dyn = lastSlowDyn;
          lastSlowDyn = null;
          capLock = 240;
          apply();
          return;
        }
        if (capLock > 0) {
          capLock--;
        } else if (dyn > floor + 0.01) {
          lastSlowDyn = dyn;
          lastSlowAvg = avg;
          dyn = Math.max(floor, Math.round((dyn - 0.1) * 100) / 100);
          apply();
        }
      } else if (avg < 14.5) {
        smoothWindows++;
        lastSlowDyn = null;
        if (smoothWindows >= 4 && dyn < 1) {
          smoothWindows = 0;
          dyn = Math.min(1, Math.round((dyn + 0.05) * 100) / 100);
          apply();
        }
      } else {
        smoothWindows = 0;
      }
    },
  };
}
