// 내 주방: 등록된 조리 도구·계량 도구·양념·안 먹는 재료, 기본 인분, 레시피 규칙. 넣기는 '넣기' 탭에서 재료와 함께 한다 (D26).
import { h, fill, section, toast } from '../ui.js';
import { t } from '../i18n/index.js';
import { getSetting, setSetting } from '../store.js';
import { DEFAULT_KITCHEN } from '../defaults.js';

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
          Object.assign(kitchen, structuredClone(DEFAULT_KITCHEN), { pantry: [] }); // 양념은 재고에 그대로
          await save(); drawMain();
        }
      }, t('kitchen.reset'))
    );
  };

  const change = (d) => {
    kitchen.servings = Math.min(10, Math.max(1, kitchen.servings + d));
    save(); drawMain();
  };

  const listSection = (key) => section(`${t(`kitchen.${key}`)} (${kitchen[key].length})`,
    kitchen[key].length
      ? h('div', { class: 'chips' }, kitchen[key].map((item) => h('span', { class: 'chip' },
          item,
          h('button', {
            class: 'chip-x', 'aria-label': t('kitchen.remove', { item }),
            onclick: () => { kitchen[key] = kitchen[key].filter((x) => x !== item); save(t('kitchen.removed')); drawMain(); }
          }, '×'))))
      : h('p', { class: 'hint' }, t('kitchen.empty'))
  );

  drawMain();
  return root;
}
