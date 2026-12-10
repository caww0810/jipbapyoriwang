// 내 주방: 등록된 조리 도구·계량 도구·양념·안 먹는 재료, 기본 인분, 레시피 규칙. 넣기는 '넣기' 탭에서 재료와 함께 한다 (D26).
import { h, fill, section, toast } from '../ui.js';
import { t } from '../i18n/index.js';
import { getSetting, setSetting } from '../store.js';
import { DEFAULT_KITCHEN } from '../defaults.js';
import { placeId, FIRST_PLACE } from '../store.js';
import { blankKitchen } from '../places.js';

// 양념·소스·오일은 재고 탭에서 관리한다 (D40)
const GROUPS = ['tools', 'measures', 'avoid'];

export async function render() {
  const kitchen = await getSetting('kitchen', DEFAULT_KITCHEN);
  const save = async (msg = t('kitchen.saved')) => { await setSetting('kitchen', kitchen); toast(msg); };
  const root = h('div', {});

  // ① 기본 화면
  const drawMain = () => {
    fill(root, 
      h('a', { class: 'btn primary wide link-btn', href: '#fridge' }, t('kitchen.goAdd')),
      h('p', { class: 'intro' }, t('kitchen.intro')),
      h('p', { class: 'hint pad' }, t('kitchen.pantryMoved')),
      h('p', { class: 'hint pad' }, t('kitchen.tapToEdit')),
      ...GROUPS.map(listSection),
      section(t('kitchen.servings'),
        h('div', { class: 'stepper' },
          h('button', { class: 'btn round', 'aria-label': '-', onclick: () => change(-1) }, '−'),
          h('span', { class: 'stepper-value' }, `${kitchen.servings} ${t('kitchen.servingsUnit')}`),
          h('button', { class: 'btn round', 'aria-label': '+', onclick: () => change(1) }, '+')
        )
      ),
      section(t('kitchen.rules'),
        h('p', { class: 'hint' }, t('kitchen.rulesHint')),
        h('textarea', {
          class: 'input', rows: 8, value: kitchen.rules,
          onchange: (e) => { kitchen.rules = e.target.value; save(); }
        })
      ),
      h('button', {
        class: 'btn ghost wide',
        onclick: async () => {
          if (!confirm(t('kitchen.resetConfirm'))) return;
          // 첫 주방은 처음 기본값으로, 다른 주방은 도구를 비운 상태로 (D58). 양념은 재고에 그대로
          Object.assign(kitchen, placeId() === FIRST_PLACE ? { ...structuredClone(DEFAULT_KITCHEN), pantry: [] } : blankKitchen(kitchen));
          await save(); drawMain();
        }
      }, t('kitchen.reset'))
    );
  };

  const change = (d) => {
    kitchen.servings = Math.min(10, Math.max(1, kitchen.servings + d));
    save(); drawMain();
  };

  // 이름을 누르면 그 자리에서 고친다 (브랜드·모델·크기 더하기 등, D43)
  let editing = null; // { key, item }
  const chipEditor = (key, item) => {
    const input = h('input', { class: 'input chip-input', value: item, placeholder: t('fridge.gearNamePh') });
    const done = async () => {
      const v = input.value.trim();
      editing = null;
      if (v && v !== item && !kitchen[key].includes(v)) { kitchen[key] = kitchen[key].map((x) => (x === item ? v : x)); await save(); }
      drawMain();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); });
    setTimeout(() => input.focus(), 0);
    return h('div', { class: 'chip-edit' }, input,
      h('button', { class: 'btn small primary', onclick: done }, t('fridge.done')),
      h('button', { class: 'btn small ghost', onclick: () => { editing = null; drawMain(); } }, t('capture.cancel')));
  };

  // 도구를 손으로 하나 더하기 (냄비·프라이팬 크기별로, D61). 기본은 넣기 탭의 영상·사진
  const adder = (key) => {
    if (editing && editing.key === key && editing.item === null) {
      const input = h('input', { class: 'input chip-input', placeholder: t('kitchen.addToolPh') });
      const done = async () => {
        const v = input.value.trim(); editing = null;
        if (v && !kitchen[key].includes(v)) { kitchen[key] = [...kitchen[key], v]; await save(); }
        drawMain();
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); });
      setTimeout(() => input.focus(), 0);
      return h('div', { class: 'chip-edit' }, input,
        h('button', { class: 'btn small primary', onclick: done }, t('kitchen.addDone')),
        h('button', { class: 'btn small ghost', onclick: () => { editing = null; drawMain(); } }, t('capture.cancel')));
    }
    return h('button', { class: 'chip chip-add', onclick: () => { editing = { key, item: null }; drawMain(); } }, t('kitchen.addTool'));
  };

  const listSection = (key) => section(`${t(`kitchen.${key}`)} (${kitchen[key].length})`,
    key === 'tools' || kitchen[key].length
      ? h('div', { class: 'chips' }, kitchen[key].map((item) => editing && editing.key === key && editing.item === item ? chipEditor(key, item) : h('span', { class: 'chip' },
          h('span', { class: 'chip-label', onclick: () => { editing = { key, item }; drawMain(); } }, item),
          h('button', {
            class: 'chip-x', 'aria-label': t('kitchen.remove', { item }),
            onclick: () => { kitchen[key] = kitchen[key].filter((x) => x !== item); save(t('kitchen.removed')); drawMain(); }
          }, '×'))), key === 'tools' ? adder(key) : null)
      : h('p', { class: 'hint' }, t('kitchen.empty'))
  );

  drawMain();
  return root;
}
