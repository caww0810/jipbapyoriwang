// AI 작업 중 화면: 지금 어느 단계인지, 몇 초 지났는지 보여 주고, 취소할 수 있게 한다.
import { h } from '../ui.js';
import { t } from '../i18n/index.js';

export function workingPanel({ firstText, onCancel }) {
  const ctrl = new AbortController();
  const stage = h('p', { class: 'stage' }, firstText);
  const bar = h('div', { class: 'progress', hidden: true }, h('div', { class: 'progress-fill' }));
  const clock = h('p', { class: 'hint elapsed' }, '');
  const slowTip = h('p', { class: 'hint slow-tip', hidden: true }, t('working.slowTip'));
  let sec = 0;
  const timer = setInterval(() => {
    sec++;
    clock.textContent = t('working.elapsed', { sec });
    if (sec === 60) slowTip.hidden = false;
  }, 1000);

  const el = h('div', { class: 'working' },
    h('div', { class: 'spinner', 'aria-hidden': 'true' }),
    stage, bar, clock, slowTip,
    h('button', { class: 'btn ghost wide', onclick: () => { ctrl.abort(); stop(); onCancel(); } }, t('working.cancel'))
  );

  const stop = () => clearInterval(timer);

  // analyze()의 onStatus 에 그대로 넘긴다.
  const update = (kind, info = {}) => {
    if (kind === 'upload') {
      bar.hidden = false;
      bar.firstChild.style.width = `${info.pct}%`;
      stage.textContent = t('working.upload', { pct: info.pct, mb: info.mb });
    } else {
      bar.hidden = true;
      if (kind === 'preparing') stage.textContent = t('working.preparing');
      if (kind === 'thinking') stage.textContent = t('working.thinking');
      if (kind === 'retry') stage.textContent = t('working.retry', { n: info.index + 1 });
    }
  };

  return { el, update, stop, signal: ctrl.signal };
}
