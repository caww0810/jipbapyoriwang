// 내 주방: 영상·사진·글로 한 번에 등록 (AI가 알아보고, 확인 후 추가). 등록된 항목은 × 로 뺄 수 있다.
import { h, fill, section, toast } from '../ui.js';
import { t } from '../i18n/index.js';
import { getSetting, setSetting } from '../store.js';
import { DEFAULT_KITCHEN } from '../defaults.js';
import { captureBox } from './capture.js';
import { workingPanel } from './working.js';
import { analyze, cleanList } from '../ai/index.js';
import * as prompt from '../prompts/kitchen.js';

const GROUPS = ['tools', 'measures', 'pantry', 'avoid'];

export async function render() {
  const kitchen = await getSetting('kitchen', DEFAULT_KITCHEN);
  const save = async (msg = t('kitchen.saved')) => { await setSetting('kitchen', kitchen); toast(msg); };
  const root = h('div', {});

  // ① 기본 화면
  const drawMain = () => {
    fill(root, 
      captureBox({ title: t('kitchen.captureTitle'), hint: t('kitchen.captureHint'), onSubmit: run }),
      h('p', { class: 'intro' }, t('kitchen.intro')),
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
          Object.assign(kitchen, structuredClone(DEFAULT_KITCHEN));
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

  // ② AI가 보는 중
  const run = async ({ files, text }) => {
    const isVideo = files.some((f) => f.type.startsWith('video/'));
    const isVoice = files.some((f) => f.type.startsWith('audio/'));
    const panel = workingPanel({ firstText: t(isVideo ? 'kitchen.workingVideo' : isVoice ? 'kitchen.workingVoice' : 'kitchen.working'), onCancel: drawMain });
    fill(root, panel.el);
    try {
      const result = await analyze({
        system: prompt.SYSTEM, instruction: prompt.INSTRUCTION, files, text,
        onStatus: panel.update, signal: panel.signal
      });
      drawReview(result);
    } catch (e) {
      if (e.kind !== 'cancelled') drawError(e);
    } finally {
      panel.stop();
    }
  };

  const drawError = (e) => {
    const map = { nokey: 'ai.noKey', badkey: 'ai.badKey', offline: 'ai.offline', toobig: 'ai.tooBig', busy: 'ai.busy', quota: 'ai.quota', timeout: 'ai.timeout' };
    fill(root, h('div', { class: 'working' },
      h('p', { class: 'status error' }, map[e.kind] ? t(map[e.kind]) : t('ai.fail', { message: e.message })),
      e.kind === 'nokey' || e.kind === 'badkey'
        ? h('a', { class: 'btn primary wide link-btn', href: '#settings' }, t('ai.goSettings'))
        : null,
      h('button', { class: 'btn ghost wide', onclick: drawMain }, t('kitchen.back'))
    ));
  };

  // ③ 확인: AI가 찾은 것 중 새로 넣을 것을 고른다
  const drawReview = (result) => {
    const picks = [];
    const groups = GROUPS.map((key) => {
      const found = cleanList(result[key]);
      const fresh = found.filter((x) => !kitchen[key].includes(x));
      if (!fresh.length) return null;
      return section(t(`kitchen.${key}`), h('div', { class: 'checklist' }, fresh.map((name) => {
        const box = h('input', { type: 'checkbox', checked: true });
        picks.push({ key, name, box });
        return h('label', { class: 'check' }, box, h('span', {}, name));
      })));
    }).filter(Boolean);
    const unsure = cleanList(result.unsure);
    const foods = cleanList(result.foods);

    fill(root, 
      h('p', { class: 'intro' }, picks.length ? t('kitchen.reviewIntro', { count: picks.length }) : t('kitchen.reviewNone')),
      ...groups,
      unsure.length ? section(t('kitchen.unsure'), h('p', { class: 'hint' }, unsure.join(', '))) : null,
      foods.length ? section(t('kitchen.foodsTitle'),
        h('p', { class: 'hint' }, t('kitchen.foodsHint')),
        h('p', {}, foods.join(', ')),
        h('a', { class: 'btn wide link-btn', href: '#fridge' }, t('kitchen.goFridge'))) : null,
      picks.length ? h('button', {
        class: 'btn primary wide',
        onclick: async () => {
          let n = 0;
          for (const p of picks) if (p.box.checked && !kitchen[p.key].includes(p.name)) { kitchen[p.key].push(p.name); n++; }
          await save(t('kitchen.added', { count: n }));
          drawMain();
        }
      }, t('kitchen.addSelected')) : null,
      h('button', { class: 'btn ghost wide', onclick: drawMain }, t('kitchen.back'))
    );
  };

  drawMain();
  return root;
}
