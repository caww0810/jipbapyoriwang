// 내 주방 설정: 조리 도구, 계량 도구, 늘 있는 양념, 안 먹는 재료, 기본 인분, 레시피 규칙 메모.
import { h, section, toast } from '../ui.js';
import { t } from '../i18n/index.js';
import { getSetting, setSetting } from '../store.js';
import { DEFAULT_KITCHEN } from '../defaults.js';

export async function render() {
  const kitchen = await getSetting('kitchen', DEFAULT_KITCHEN);
  const save = async () => { await setSetting('kitchen', kitchen); toast(t('kitchen.saved')); };

  const root = h('div', {});
  const draw = () => {
    root.replaceChildren(
      h('p', { class: 'intro' }, t('kitchen.intro')),
      chipSection('tools'),
      chipSection('measures'),
      chipSection('pantry'),
      chipSection('avoid'),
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
          Object.assign(kitchen, structuredClone(DEFAULT_KITCHEN));
          await save(); draw();
        }
      }, t('kitchen.reset'))
    );
  };

  const change = (d) => {
    kitchen.servings = Math.min(10, Math.max(1, kitchen.servings + d));
    save(); draw();
  };

  const chipSection = (key) => {
    const input = h('input', { class: 'input', type: 'text', placeholder: t('kitchen.addPlaceholder'), enterKeyHint: 'done' });
    const add = () => {
      const v = input.value.trim();
      if (!v || kitchen[key].includes(v)) { input.value = ''; return; }
      kitchen[key].push(v);
      save(); draw();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    return section(t(`kitchen.${key}`),
      h('div', { class: 'chips' },
        kitchen[key].map((item) => h('span', { class: 'chip' },
          item,
          h('button', {
            class: 'chip-x', 'aria-label': t('kitchen.remove', { item }),
            onclick: () => { kitchen[key] = kitchen[key].filter((x) => x !== item); save(); draw(); }
          }, '×')
        ))
      ),
      h('div', { class: 'row' }, input, h('button', { class: 'btn', onclick: add }, t('kitchen.add')))
    );
  };

  draw();
  return root;
}
