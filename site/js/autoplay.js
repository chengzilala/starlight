// 星河圣诞树 · 自动巡演调度器（新增模块）
// 进入页面后按幕单逐幕演出，总时长 = 各幕自身时长累加（不写死），任何时刻点按钮即可停止。
// 浏览器禁止无用户手势自动出声：进场先尝试开音乐，被拦截则在首次点击 / 按键时补开。

export function createAutoPlay({ steps = [], onState, music }) {
  let timers = [];
  let active = false;
  let musicByAuto = false;

  // 总时长由幕单决定：每一幕的结束时间 = 开始时刻 at + 自身时长 dur，取最后一幕的结束时间
  const total = steps.reduce((end, step) => Math.max(end, step.at + (step.dur || 0)), 0);

  const clearTimers = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };

  async function bootMusic() {
    if (!active || musicByAuto || music.isOn()) return;
    const ok = await music.tryStart();
    if (ok && active) musicByAuto = true;
  }

  function onGesture(e) {
    if (!active || musicByAuto || music.isOn()) return;
    const t = e.target;
    // 点这几个按钮时不补开音乐：避免「想关音乐/停巡演」反而把音乐打开，
    // 也避免和「点曲目切歌」并发抢着起播（旧曲先响、新曲又起，听着就乱）
    if (t && t.closest && t.closest('#autoBtn, #autoDockBtn, #musicBtn, .file-btn, #songGroup')) return;
    if (e.type === 'keydown' && t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    bootMusic();
  }

  function attachGesture() {
    window.addEventListener('pointerdown', onGesture, true);
    window.addEventListener('keydown', onGesture, true);
  }
  function detachGesture() {
    window.removeEventListener('pointerdown', onGesture, true);
    window.removeEventListener('keydown', onGesture, true);
  }

  function stop(reason = 'user') {
    if (!active) return;
    active = false;
    clearTimers();
    detachGesture();
    if (musicByAuto) {
      musicByAuto = false;
      music.stop();
    }
    onState?.(reason === 'finish' ? 'finish' : 'stop');
  }

  function start() {
    if (active) return;
    active = true;
    musicByAuto = false;
    clearTimers();
    onState?.('start');
    steps.forEach((step) => {
      if (step.at <= 0) {
        step.run?.();
        return;
      }
      timers.push(setTimeout(() => { if (active) step.run?.(); }, step.at * 1000));
    });
    if (total > 0) timers.push(setTimeout(() => stop('finish'), total * 1000));
    attachGesture();
    bootMusic();
  }

  return {
    start,
    stop: () => stop('user'),
    isActive: () => active,
    getTotal: () => total,
  };
}
