// 요리 탭: 가진 재료(재고)·도구(내 주방)로 요리 추천 → 레시피 → 고쳐 달라고 하기 → 저장 (D45).
// 레시피는 내 주방의 '레시피 규칙 메모'를 따른다 (2인분, g·ml, 순서에 양 괄호, 강불·중불·약불, 고치면 전체 다시).
import { h, fill, toast } from '../ui.js';
import { t } from '../i18n/index.js';
import { getAll, put, remove, newId, getSetting } from '../store.js';
import { DEFAULT_KITCHEN } from '../defaults.js';
import { analyze } from '../ai/index.js';
import { workingPanel } from './working.js';
import { today, daysLeft } from '../date.js';
import * as prompt from '../prompts/cook.js';

const TYPES = ['any', 'rice', 'soup', 'noodle', 'side', 'main'];

// 탭을 옮겨 다녀도 마지막 추천과 고르던 조건이 남아 있게 (앱을 닫으면 사라짐)
const state = { type: 'any', soonFirst: true, want: '', dishes: null };

export async function render() {
  const root = h('div', {});
  const inventory = (await getAll('inventory')).filter((x) => x.status !== 'used');
  const kitchen = await getSetting('kitchen', DEFAULT_KITCHEN);
  const ctx = () => prompt.context({ inventory, kitchen, today: today() });

  const ask = async (firstText, instruction, onDone, retry) => {
    const panel = workingPanel({ firstText, onCancel: drawMain, input: 'text' });
    fill(root, panel.el);
    try {
      const result = await analyze({ system: prompt.SYSTEM, instruction, onStatus: panel.update, signal: panel.signal });
      if (!panel.signal.aborted) onDone(result);
    } catch (e) {
      if (e.kind !== 'cancelled') drawError(e, retry);
    } finally {
      panel.stop();
    }
  };

  const drawError = (e, retry) => {
    const map = { nokey: 'ai.noKey', badkey: 'ai.badKey', offline: 'ai.offline', busy: 'ai.busy', quota: 'ai.quota', timeout: 'ai.timeout', nomodel: 'ai.noModel' };
    fill(root, h('div', { class: 'working' },
      h('p', { class: 'status error' }, t(map[e.kind] || 'ai.fail')),
      h('details', { class: 'err-detail' }, h('summary', {}, t('ai.detail')), h('p', {}, e.message)),
      e.kind === 'nokey' || e.kind === 'badkey' || e.kind === 'nomodel'
        ? h('a', { class: 'btn primary wide link-btn', href: '#settings' }, t('ai.goSettings'))
        : h('button', { class: 'btn primary wide', onclick: retry }, t('cook.retry')),
      h('button', { class: 'btn ghost wide', onclick: drawMain }, t('cook.back'))
    ));
  };

  // ① 첫 화면: 조건 고르기 + 저장한 레시피
  const drawMain = async () => {
    const soon = inventory
      .filter((x) => x.kind !== 'seasoning' && daysLeft(x.expiry) != null && daysLeft(x.expiry) <= 3)
      .sort((a, b) => daysLeft(a.expiry) - daysLeft(b.expiry));
    const want = h('input', { class: 'input', value: state.want, placeholder: t('cook.wantPh'), oninput: (e) => { state.want = e.target.value; } });
    const typeRow = h('div', { class: 'filters wrap' });
    const drawTypes = () => fill(typeRow, TYPES.map((k) => h('button', {
      class: `filter${state.type === k ? ' active' : ''}`,
      onclick: () => { state.type = k; drawTypes(); }
    }, t(`cook.type.${k}`))));
    drawTypes();
    const saved = (await getAll('recipes')).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    fill(root,
      h('section', { class: 'card' },
        h('h2', {}, t('cook.title')),
        inventory.length ? null : h('p', { class: 'status error' }, t('cook.empty')),
        soon.length ? h('p', { class: 'hint soon-line' }, t('cook.soon', {
          list: soon.slice(0, 6).map((x) => `${x.name}(${daysLeft(x.expiry) < 0 ? t('cook.past') : `D-${daysLeft(x.expiry)}`})`).join(', ')
        })) : null,
        h('p', { class: 'field-label' }, t('cook.typeLabel')),
        typeRow,
        h('label', { class: 'check-line' },
          h('input', { type: 'checkbox', checked: state.soonFirst, onchange: (e) => { state.soonFirst = e.target.checked; } }),
          t('cook.soonFirst')),
        h('p', { class: 'field-label' }, t('cook.wantLabel')),
        want,
        h('button', { class: 'btn primary wide', disabled: !inventory.length, onclick: recommend }, t('cook.recommend')),
        state.dishes ? h('button', { class: 'btn ghost wide', onclick: () => drawDishes(state.dishes) }, t('cook.lastList')) : null
      ),
      saved.length ? h('h2', { class: 'list-title' }, t('cook.saved', { n: saved.length })) : null,
      saved.length ? h('div', { class: 'review-list' }, saved.map((r) => h('button', { class: 'review-row saved-recipe', onclick: () => drawRecipe(r.recipe, { savedId: r.id }) },
        h('strong', {}, r.recipe.title), h('small', {}, t('cook.savedOn', { date: (r.date || '').slice(5).replace('-', '/') }))))) : null
    );
  };

  // ② 추천
  const recommend = () => ask(t('cook.thinkingDishes'),
    prompt.recommend({ ctx: ctx(), want: state.want.trim(), type: state.type === 'any' ? '' : t(`cook.type.${state.type}`), soonFirst: state.soonFirst }),
    (res) => { state.dishes = (Array.isArray(res.dishes) ? res.dishes : []).filter((d) => d && d.name); drawDishes(state.dishes); },
    recommend);

  const drawDishes = (dishes) => fill(root,
    h('p', { class: 'intro' }, dishes.length ? t('cook.dishesIntro', { n: dishes.length }) : t('cook.noDishes')),
    h('div', { class: 'dish-list' }, dishes.map((d) => h('button', { class: 'card dish', onclick: () => openRecipe(d) },
      h('strong', { class: 'dish-name' }, d.name),
      h('small', { class: 'dish-meta' }, [d.type, d.minutes ? t('cook.minutes', { n: d.minutes }) : null, d.level].filter(Boolean).join(' · ')),
      d.why ? h('p', { class: 'dish-why' }, d.why) : null,
      (d.uses || []).length ? h('p', { class: 'dish-uses' }, t('cook.uses', { list: d.uses.join(', ') })) : null,
      (d.missing || []).length ? h('p', { class: 'dish-missing' }, t('cook.missing', { list: d.missing.join(', ') })) : h('p', { class: 'dish-ok' }, t('cook.allHave'))
    ))),
    h('button', { class: 'btn ghost wide', onclick: recommend }, t('cook.again')),
    h('button', { class: 'btn ghost wide', onclick: drawMain }, t('cook.back'))
  );

  // ③ 레시피
  const openRecipe = (dish) => ask(t('cook.thinkingRecipe', { name: dish.name }),
    prompt.recipe({ ctx: ctx(), dish }),
    (r) => drawRecipe(r, { dish }),
    () => openRecipe(dish));

  const drawRecipe = (r, { dish, savedId, round = 1 } = {}) => {
    const request = h('textarea', { class: 'input', rows: 2, placeholder: t('cook.revisePh') });
    const revise = () => {
      const req = request.value.trim();
      if (!req) { request.focus(); return; }
      ask(t('cook.thinkingRevise'), prompt.revise({ ctx: ctx(), recipe: r, request: req }),
        (nr) => drawRecipe(nr, { dish, round: round + 1 }), revise);
    };
    const ings = Array.isArray(r.ingredients) ? r.ingredients : [];
    const steps = Array.isArray(r.steps) ? r.steps : [];
    fill(root,
      h('section', { class: 'card recipe' },
        round > 1 ? h('p', { class: 'badge' }, t('cook.revised', { n: round })) : null,
        h('h2', { class: 'recipe-title' }, r.title || dish?.name || ''),
        h('p', { class: 'hint' }, [r.servings ? t('cook.servings', { n: r.servings }) : null, r.minutes ? t('cook.minutes', { n: r.minutes }) : null].filter(Boolean).join(' · ')),
        (r.tools || []).length ? h('p', { class: 'hint' }, t('cook.tools', { list: r.tools.join(', ') })) : null,
        h('h3', {}, t('cook.ingredients')),
        h('ul', { class: 'ing-list' }, ings.map((x) => h('li', { class: x.have === false ? 'no' : '' },
          h('span', {}, x.name), h('span', { class: 'amt' }, x.amount || ''), x.have === false ? h('small', {}, t('cook.notHave')) : null))),
        h('h3', {}, t('cook.steps')),
        h('ol', { class: 'step-list' }, steps.map((s) => h('li', {}, String(s).replace(/^\s*\d+[.)]\s*/, '')))),
        (r.substitutes || []).length ? [h('h3', {}, t('cook.substitutes')), h('ul', { class: 'tip-list' }, r.substitutes.map((x) => h('li', {}, x)))] : null,
        (r.tips || []).length ? [h('h3', {}, t('cook.tips')), h('ul', { class: 'tip-list' }, r.tips.map((x) => h('li', {}, x)))] : null
      ),
      h('section', { class: 'card' },
        h('h2', {}, t('cook.reviseTitle')),
        h('p', { class: 'hint' }, t('cook.reviseHint')),
        request,
        h('button', { class: 'btn primary wide', onclick: revise }, t('cook.revise'))
      ),
      savedId
        ? h('button', { class: 'btn ghost wide', onclick: async () => {
            const old = (await getAll('recipes')).find((x) => x.id === savedId);
            await remove('recipes', savedId);
            toast(t('cook.deleted'), { label: t('inventory.undo'), onclick: async () => { if (old) await put('recipes', old); drawMain(); } });
            drawMain();
          } }, t('cook.delete'))
        : h('button', { class: 'btn primary wide', onclick: async () => {
            await put('recipes', { id: newId(), date: today(), savedAt: Date.now(), promptVersion: prompt.VERSION, dish: dish || null, recipe: r });
            toast(t('cook.savedToast'));
          } }, t('cook.save')),
      state.dishes && !savedId ? h('button', { class: 'btn ghost wide', onclick: () => drawDishes(state.dishes) }, t('cook.backToList')) : null,
      h('button', { class: 'btn ghost wide', onclick: drawMain }, t('cook.back'))
    );
    window.scrollTo(0, 0);
  };

  drawMain();
  return root;
}
