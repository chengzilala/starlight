// 星河圣诞树 · 无障碍增强（新增模块，不改上游交互逻辑）
// 1) aria-pressed 跟随 .active 状态  2) 侧栏 aria-expanded  3) 弹窗焦点还原 + Tab 守卫
export function initA11y() {
  // 1. 所有带 aria-pressed 的开关按钮，状态永远反映当前 .active
  document.querySelectorAll('[aria-pressed]').forEach((el) => {
    const sync = () => {
      const on = el.classList.contains('active');
      if (el.getAttribute('aria-pressed') !== String(on)) el.setAttribute('aria-pressed', String(on));
    };
    sync();
    new MutationObserver(sync).observe(el, { attributes: true, attributeFilter: ['class'] });
  });

  // 2. 侧栏开关状态
  const dock = document.getElementById('controlDock');
  const tab = document.getElementById('toggleUiBtn');
  if (dock && tab) {
    const syncDock = () => tab.setAttribute('aria-expanded', String(!dock.classList.contains('ui-hidden')));
    syncDock();
    new MutationObserver(syncDock).observe(dock, { attributes: true, attributeFilter: ['class'] });
  }

  // 3. 弹窗焦点：打开前记下来源，关闭后还原；Tab 锁在弹窗内（心愿 / 点亮一颗心 / MBTI 弹窗通用）
  ['wishModal', 'heartModal', 'nameModal', 'mbtiModal', 'aboutModal', 'videoModal'].forEach((id) => {
    const modal = document.getElementById(id);
    if (!modal) return;
    let opener = null;
    const focusables = () => [...modal.querySelectorAll('button, textarea, input, a[href]')]
      .filter((n) => !n.disabled && n.getClientRects().length > 0);

    new MutationObserver(() => {
      if (!modal.hidden) {
        opener = document.activeElement;
      } else if (opener && document.contains(opener) && opener.getClientRects().length > 0) {
        opener.focus();
        opener = null;
      }
    }).observe(modal, { attributes: true, attributeFilter: ['hidden'] });

    modal.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const list = focusables();
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  });
}
