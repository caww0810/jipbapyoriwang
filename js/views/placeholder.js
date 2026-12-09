// 아직 만들지 않은 화면 (냉장고·재고·요리). 다음 단계에서 하나씩 채운다.
import { h } from '../ui.js';
import { t } from '../i18n/index.js';

const ICONS = { fridge: '🧊', inventory: '📋', cook: '🍳' };

export function render(name) {
  return h('div', { class: 'placeholder' },
    h('div', { class: 'placeholder-icon', 'aria-hidden': 'true' }, ICONS[name] || '🍚'),
    h('p', { class: 'placeholder-text' }, t(`placeholder.${name}`)),
    h('p', { class: 'badge' }, t('placeholder.soon'))
  );
}
