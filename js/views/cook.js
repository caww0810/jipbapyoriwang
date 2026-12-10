// 요리 탭: 가진 재료(재고)·도구(내 주방)로 요리 추천 → 레시피 → 고쳐 달라고 하기 → 저장 (D45).
// 레시피는 내 주방의 '레시피 규칙 메모'를 따른다 (2인분, g·ml, 순서에 양 괄호, 강불·중불·약불, 고치면 전체 다시).
import { h, fill, toast } from '../ui.js';
import { t } from '../i18n/index.js';
import { quotaText, usageLine } from './quota.js';
import { getAll, put, remove, newId, getSetting, setSetting } from '../store.js';
import { DEFAULT_KITCHEN } from '../defaults.js';
import { analyze } from '../ai/index.js';
import { workingPanel } from './working.js';
import { today, itemDays } from '../date.js';
import * as prompt from '../prompts/cook.js';
import { sameKey } from '../names.js';
import { placeId } from '../store.js';
import { staleBox } from './places.js';
import { logForm, logsFor, allLogs, starText } from './cooklog.js';
import { icon } from '../icons.js';

const TYPES = ['any', 'rice', 'soup', 'noodle', 'side', 'main'];

// 탭을 옮겨 다녀도 마지막 추천과 고르던 조건이 남아 있게
const state = { type: 'any', soonFirst: true, want: '', dishes: null, at: 0, recipes: {}, shown: [] };

// AI를 아끼려고 마지막 추천과 한 번 받은 레시피를 기기에 둔다 (D48).
// 앱을 닫았다 열어도 남고, 같은 요리를 다시 누르면 AI를 부르지 않는다.
const CACHE = 'cookCache';
const MAX_RECIPES = 20;
let loaded = null; // 어느 주방의 추천을 불러왔는지 (주방마다 따로, D58)
async function loadCache() {
  if (loaded === placeId()) return;
  loaded = placeId();
  Object.assign(state, { dishes: null, at: 0, recipes: {}, shown: [] });
  const c = await getSetting(CACHE, null);
  if (c && Array.isArray(c.dishes)) Object.assign(state, { dishes: c.dishes, at: c.at || 0, recipes: c.recipes || {}, shown: c.shown || [] });
}
function saveCache() {
  const names = Object.keys(state.recipes);
  if (names.length > MAX_RECIPES) names.slice(0, names.length - MAX_RECIPES).forEach((n) => delete state.recipes[n]);
  return setSetting(CACHE, { dishes: state.dishes, at: state.at, recipes: state.recipes, shown: state.shown });
}
// 레시피 규칙이 바뀌기 전(지시문 cook-10 이하)에 받은 것은 다시 받는다 (D60: 양념 큰술·감칠맛·도구 크기)
const cachedRecipe = (name) => { const c = state.recipes[name]; return c && c.v === prompt.VERSION ? c : null; };
// 도구 한 줄: 예전 레시피는 글자, 새 레시피는 { need, mine, sizeUnknown, note } (D60)
const toolOf = (x) => (typeof x === 'string' ? { need: x, mine: null, sizeUnknown: false, note: '' } : { need: String(x?.need || x?.name || ''), mine: x?.mine || null, sizeUnknown: !!x?.sizeUnknown, note: x?.note || '' });
const hasSize = (name) => /\d\s*(cm|센티|mm|L|ℓ|리터|ml|인용|호)/i.test(name);

// 음식 분류 배지 (D50): 목록에 있는 말만 둘까지. 퓨전 같은 모호한 말은 버린다
export const cuisineOf = (d) => {
  const raw = String(d.cuisine || d.category || '').split(/[·,/|\s]+/).map((x) => x.trim()).filter(Boolean);
  const ok = raw.filter((x) => prompt.CUISINES.includes(x));
  if (!ok.length && prompt.CUISINES.includes(String(d.type || '').trim())) ok.push(String(d.type).trim());
  return [...new Set(ok)].slice(0, 2).join('·');
};
// 타일 위쪽 색 띠: 분류마다 색 (D54)
const TINT = { 한식: '#E8833A', 분식: '#E26D5A', 중식: '#C0392B', 일식: '#3A6EA5', 양식: '#7A5C3E', 이탈리안: '#3F8F5A', 프렌치: '#5B5BA8', 스페인: '#C9822B', 아메리칸: '#8A4B3A', 멕시칸: '#6E9A2F', 동남아: '#B8860B', 태국: '#B8860B', 베트남: '#4E9A8A', 인도: '#C46A1A', 중동: '#9C6B3F' };
export const cuisineColor = (d) => TINT[cuisineOf(d).split('·')[0]] || '#B9A797';

const atText = (ms) => { const d = new Date(ms); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

export async function render({ rerender } = {}) {
  const root = h('div', {});
  await loadCache();
  const inventory = (await getAll('inventory')).filter((x) => x.status !== 'used');
  const kitchen = await getSetting('kitchen', DEFAULT_KITCHEN);
  const ctx = () => prompt.context({ inventory, kitchen, today: today() });

  // AI가 '없는 재료'로 잘못 적는 것 바로잡기 (D46)
  // ① 물·얼음은 늘 있는 것 ② 밥과 쌀은 다른 것: 밥이 없으면 '없는 재료'지만, 쌀이 있으면 "(쌀로 지어서)"를 붙임 (D47)
  const keys = inventory.map((x) => sameKey(x.name));
  const hasRice = keys.some((k) => /(쌀|백미|현미)$/.test(k));
  const isRice = (name) => /^(밥|쌀밥|흰밥|공깃밥|공기밥|따뜻한밥|찬밥|밥\d.*)$/.test(sameKey(name));
  const alwaysHave = (name) => {
    const k = sameKey(name);
    if (/^(물|정수|생수|찬물|냉수|뜨거운물|끓는물|따뜻한물|얼음|얼음물)$/.test(k)) return true;
    return keys.includes(k);
  };
  // 이름만 짧게: AI가 붙인 괄호 설명은 뺀다 (예: "밥 (발아현미로 즉석 밥을…)" → "밥")
  const realMissing = (list) => [...new Set((Array.isArray(list) ? list : [])
    .map((m) => String(m || '').replace(/\s*[(（][^)）]*[)）]/g, '').trim()).filter((m) => m && !alwaysHave(m)))]
    .map((m) => (hasRice && isRice(m) ? `${m} ${t('cook.cookRice')}` : m));
  // 대체·생략 가능한 재료 (D55): "두반장 → 고추장+된장", 빼도 됨: "파르메산 치즈"
  const listOf = (v) => (Array.isArray(v) ? v : []).map((x) => String(x).trim()).filter(Boolean);
  const swapsOf = (d) => listOf(d.swaps);
  const optionalOf = (d) => listOf(d.optional);
  // ③ 기한이 지난 재료를 쓰는 요리에는 안전 안내 (D46). 냉동 보관 중인 것은 빼고 (D47)
  const expired = inventory.filter((x) => itemDays(x) != null && itemDays(x) < 0);
  const expiredIn = (names) => expired.filter((x) => (names || []).some((n) => {
    const a = sameKey(n), b = sameKey(x.name);
    return a && b && (a.includes(b) || b.includes(a));
  }));
  const pastWarn = (list) => list.length ? h('p', { class: 'past-warn' }, t('cook.pastWarn', {
    list: list.map((x) => t('cook.pastItem', { name: x.name, n: -itemDays(x) })).join(', ')
  })) : null;

  const ask = async (firstText, instruction, onDone, retry, opts = {}) => {
    const panel = workingPanel({ firstText, onCancel: drawMain, input: 'text' });
    fill(root, panel.el);
    try {
      const result = await analyze({ system: prompt.SYSTEM, instruction, onStatus: panel.update, signal: panel.signal, search: !!opts.search });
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
      h('p', { class: 'status error' }, e.kind === 'quota' ? quotaText(e) : t(map[e.kind] || 'ai.fail')),
      e.kind === 'quota' ? usageLine() : null,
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
      .filter((x) => x.kind !== 'seasoning' && itemDays(x) != null && itemDays(x) <= 3)
      .sort((a, b) => itemDays(a) - itemDays(b));
    const want = h('input', { class: 'input', value: state.want, placeholder: t('cook.wantPh'), oninput: (e) => { state.want = e.target.value; } });
    const typeRow = h('div', { class: 'filters wrap' });
    const drawTypes = () => fill(typeRow, TYPES.map((k) => h('button', {
      class: `filter${state.type === k ? ' active' : ''}`,
      onclick: () => { state.type = k; drawTypes(); }
    }, t(`cook.type.${k}`))));
    drawTypes();
    const saved = (await getAll('recipes')).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    const logs = await allLogs();
    const madeCount = (r) => logs.filter((x) => x.savedId === r.id || x.title === r.recipe.title).length;
    fill(root,
      staleBox(rerender || drawMain),
      h('section', { class: 'card' },
        h('h2', {}, t('cook.title')),
        inventory.length ? null : h('p', { class: 'status error' }, t('cook.empty')),
        soon.length ? h('p', { class: 'hint soon-line' }, t('cook.soon', {
          list: soon.slice(0, 6).map((x) => `${x.name}(${itemDays(x) < 0 ? t('cook.past') : `D-${itemDays(x)}`})`).join(', ')
        })) : null,
        h('p', { class: 'field-label' }, t('cook.typeLabel')),
        typeRow,
        h('label', { class: 'check-line' },
          h('input', { type: 'checkbox', checked: state.soonFirst, onchange: (e) => { state.soonFirst = e.target.checked; } }),
          t('cook.soonFirst')),
        h('p', { class: 'field-label' }, t('cook.wantLabel')),
        want,
        h('button', { class: 'btn primary wide', disabled: !inventory.length, onclick: () => recommend() }, t('cook.recommend')),
        state.dishes && state.dishes.length ? h('button', { class: 'btn ghost wide', onclick: () => drawDishes(state.dishes) }, t('cook.lastList', { at: atText(state.at) })) : null
      ),
      saved.length ? h('h2', { class: 'list-title' }, t('cook.saved', { n: saved.length })) : null,
      saved.length ? h('div', { class: 'review-list' }, saved.map((r) => h('button', { class: 'review-row saved-recipe', onclick: () => drawRecipe(r.recipe, { savedId: r.id, savedDish: r.dish }) },
        h('strong', {}, r.recipe.title), h('small', {}, t(madeCount(r) ? 'cook.savedLogged' : 'cook.savedOn', { date: (r.date || '').slice(5).replace('-', '/'), n: madeCount(r) }))))) : null,
      logs.length ? h('a', { class: 'btn ghost wide link-btn', href: '#log' }, t('cook.logLink', { n: logs.length })) : null
    );
  };

  // ② 추천
  // AI 답의 모양이 조금 달라도 요리 목록을 찾아낸다 (D49):
  // {"dishes":[…]}, 그냥 […], 다른 이름의 목록, "title"/"요리" 같은 다른 이름 칸
  const pickDishes = (res) => {
    let list = Array.isArray(res) ? res : Array.isArray(res?.dishes) ? res.dishes
      : Object.values(res || {}).find((v) => Array.isArray(v)) || (res && (res.name || res.title) ? [res] : []);
    return list.map((d) => (typeof d === 'string' ? { name: d } : d))
      .filter((d) => d && typeof d === 'object')
      .map((d) => ({ ...d, name: String(d.name || d.title || d.dish || d['요리'] || d['이름'] || '').trim() }))
      .filter((d) => d.name);
  };

  // "다른 요리 추천 받기"는 방금 보여 준 요리를 빼고 고르게 한다.
  // 목록이 비면 한 번 더, 이번엔 조건을 풀고 묻는다 (D49)
  const recommend = (relaxed = false) => ask(t(relaxed ? 'cook.thinkingAgain' : 'cook.thinkingDishes'),
    prompt.recommend({ ctx: ctx(), want: state.want.trim(), type: state.type === 'any' ? '' : t(`cook.type.${state.type}`), soonFirst: state.soonFirst, avoid: relaxed ? [] : state.shown, relaxed }),
    (res) => {
      const found = pickDishes(res);
      if (!found.length && !relaxed) { recommend(true); return; }
      state.dishes = found.slice(0, prompt.COUNT);
      if (!found.length) state.raw = JSON.stringify(res).slice(0, 600);
      state.at = Date.now();
      state.shown = [...state.dishes.map((d) => d.name), ...state.shown.filter((n) => !state.dishes.some((d) => d.name === n))].slice(0, 12);
      saveCache();
      drawDishes(state.dishes);
    },
    () => recommend());

  const drawDishes = (dishes) => { window.scrollTo(0, 0); fill(root,
    h('p', { class: 'intro' }, dishes.length ? t('cook.dishesIntro', { n: dishes.length }) : t('cook.noDishes')),
    h('div', { class: 'grid2 dish-grid' }, dishes.map((d) => {
      const miss = realMissing(d.missing);
      const past = expiredIn(d.uses);
      return h('button', { class: 'tile dish', onclick: () => openRecipe(d), style: `--tint:${cuisineColor(d)}` },
        cuisineOf(d) ? h('span', { class: 'cu' }, cuisineOf(d)) : null,
        h('strong', { class: 't dish-name' }, d.name),
        miss.length
          ? h('span', { class: 'w dish-missing' }, t('cook.missShort', { n: miss.length, list: miss.slice(0, 2).join(', ') }))
          : swapsOf(d).length || optionalOf(d).length ? null : h('span', { class: 'w dish-ok' }, t('cook.allHave')),
        swapsOf(d).length ? h('span', { class: 'w swap' }, t('cook.swapShort', { list: swapsOf(d).slice(0, 2).join(', ') })) : null,
        optionalOf(d).length ? h('span', { class: 'w swap' }, t('cook.optionalShort', { list: optionalOf(d).slice(0, 2).join(', ') })) : null,
        past.length ? h('span', { class: 'w past' }, t('cook.pastShort')) : null,
        h('span', { class: 's' }, [d.minutes ? t('cook.minutes', { n: d.minutes }) : null, d.level].filter(Boolean).join(' · '),
          cachedRecipe(d.name) ? h('span', { class: 'dish-ready' }, ' · ', t('cook.readyShort')) : null));
    })),
    !dishes.length && state.raw ? h('details', { class: 'err-detail' }, h('summary', {}, t('ai.detail')), h('p', {}, state.raw)) : null,
    dishes.length ? h('p', { class: 'hint' }, t('cook.againHint')) : null,
    h('button', { class: `btn ${dishes.length ? 'ghost' : 'primary'} wide`, onclick: () => recommend() }, t('cook.again')),
    h('button', { class: 'btn ghost wide', onclick: drawMain }, t('cook.back'))
  ); };

  // ③ 레시피
  // 한 번 받은 레시피는 기기에 있는 것을 바로 보여 준다(AI 안 부름)
  const keep = (dish, r, round) => { state.recipes[dish.name] = { r, round, v: prompt.VERSION }; saveCache(); };
  const openRecipe = (dish) => {
    const c = cachedRecipe(dish.name);
    if (c) return drawRecipe(c.r, { dish, round: c.round || 1 });
    return ask(t('cook.thinkingRecipe', { name: dish.name }),
      prompt.recipe({ ctx: ctx(), dish }),
      (r) => { keep(dish, r, 1); drawRecipe(r, { dish }); },
      () => openRecipe(dish), { search: true });
  };

  // 레시피 끝: 참고한 웹 레시피(출처)와, 직접 비교해 볼 검색 링크 (D56)
  const sourcesBlock = (r, name) => {
    const src = (Array.isArray(r.sources) ? r.sources : []).filter((x) => x && x.uri);
    const q = encodeURIComponent(name || r.title || '');
    const suggest = r.searchSuggest ? h('div', { class: 'search-suggest' }) : null;
    if (suggest) suggest.attachShadow({ mode: 'open' }).innerHTML = r.searchSuggest; // Google이 꼭 보여 달라는 검색 추천 (모양 그대로)
    return [
      h('h3', {}, t('cook.sourcesTitle')),
      src.length
        ? h('ol', { class: 'source-list' }, src.map((x) => h('li', {}, h('a', { href: x.uri, target: '_blank', rel: 'noopener' }, x.title || x.uri))))
        : h('p', { class: 'hint' }, t('cook.sourcesNone')),
      suggest,
      h('p', { class: 'hint compare-title' }, t('cook.compareTitle')),
      h('div', { class: 'compare-row' },
        h('a', { class: 'btn ghost', href: `https://www.10000recipe.com/recipe/list.html?q=${q}`, target: '_blank', rel: 'noopener' }, t('cook.compare10000')),
        h('a', { class: 'btn ghost', href: `https://www.youtube.com/results?search_query=${q}%20%EB%A0%88%EC%8B%9C%ED%94%BC`, target: '_blank', rel: 'noopener' }, t('cook.compareYoutube')))
    ];
  };

  // 도구: 필요한 크기('지름 26cm 이상 프라이팬')와 내 도구. 내 도구에 크기가 없으면 한 번 묻고 이름에 붙여 기억한다 (D60, AI 안 씀)
  // 크기 없는 도구("프라이팬")의 크기를 묻는다. 같은 종류가 여러 개일 수 있으니 크기를 여러 개 넣고,
  // 저장하면 "프라이팬 20cm", "프라이팬 28cm"처럼 크기별 도구로 나눠 기억한다 (D61, AI 안 씀)
  const sizeAsk = (mine) => {
    const sizes = [];
    const input = h('input', { class: 'input size-input', type: 'text', inputmode: 'decimal', placeholder: '24' });
    const chips = h('div', { class: 'chips size-chips' });
    const drawChips = () => chips.replaceChildren(...sizes.map((n) => h('span', { class: 'chip' }, h('span', { class: 'chip-label' }, `${n}cm`),
      h('button', { class: 'chip-x', 'aria-label': `${n}cm`, onclick: () => { sizes.splice(sizes.indexOf(n), 1); drawChips(); } }, '×'))));
    // "20 24 28"처럼 한 번에 여러 개를 적어도 된다
    const take = () => {
      for (const m of input.value.match(/\d+(?:\.\d+)?/g) || []) {
        const n = Number(m);
        if (n >= 5 && n <= 80 && !sizes.includes(n)) sizes.push(n);
      }
      sizes.sort((x, y) => x - y);
      input.value = ''; drawChips();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') take(); });
    const box = h('div', { class: 'size-ask' },
      h('p', {}, t('cook.sizeAsk', { name: mine })),
      h('div', { class: 'size-row' }, input, h('span', {}, 'cm'), h('button', { class: 'btn small', onclick: take }, t('cook.sizeAdd'))),
      chips,
      h('div', { class: 'size-row' },
        h('button', { class: 'btn small primary', onclick: async () => {
          take();
          if (!sizes.length) { input.focus(); return; }
          const named = sizes.map((n) => `${mine} ${n}cm`);
          const tools = [];
          for (const k of kitchen.tools || []) { if (k === mine) tools.push(...named.filter((x) => !tools.includes(x))); else if (!named.includes(k)) tools.push(k); }
          kitchen.tools = tools;
          await setSetting('kitchen', kitchen);
          box.replaceChildren(h('p', {}, t('cook.sizeSaved', { list: named.join(', ') })));
        } }, t('cook.sizeSave')),
        h('a', { class: 'size-video', href: '#fridge' }, t('cook.sizeByVideo'))));
    return box;
  };

  const toolsBlock = (list) => {
    const tools = (Array.isArray(list) ? list : []).map(toolOf).filter((x) => x.need);
    if (!tools.length) return null;
    const asked = new Set();
    return [h('h3', {}, t('cook.toolsTitle')), h('ul', { class: 'tool-list' }, tools.map((x) => {
      const mine = x.mine && (kitchen.tools || []).find((k) => sameKey(k) === sameKey(x.mine));
      const askSize = mine && !hasSize(mine) && !asked.has(mine);
      if (askSize) asked.add(mine);
      const li = h('li', {},
        h('strong', {}, x.need),
        x.mine ? h('span', { class: 'tool-mine' }, t('cook.toolMine', { name: x.mine })) : null,
        x.note ? h('small', {}, x.note) : null);
      if (askSize) li.append(sizeAsk(mine));
      return li;
    }))];
  };

  const drawRecipe = (r, { dish, savedId, savedDish, round = 1 } = {}) => {
    const request = h('textarea', { class: 'input', rows: 2, placeholder: t('cook.revisePh') });
    const revise = () => {
      const req = request.value.trim();
      if (!req) { request.focus(); return; }
      ask(t('cook.thinkingRevise'), prompt.revise({ ctx: ctx(), recipe: r, request: req }),
        (nr) => { if (r.sources && !nr.sources) { nr.sources = r.sources; nr.searchSuggest = r.searchSuggest; } if (dish && !savedId) keep(dish, nr, round + 1); drawRecipe(nr, { dish, round: round + 1 }); }, revise);
    };
    const ings = (Array.isArray(r.ingredients) ? r.ingredients : [])
      .map((x) => (x && x.have === false && alwaysHave(x.name) ? { ...x, have: true } : x)).filter(Boolean);
    const past = expiredIn(ings.map((x) => x.name));
    const isPast = (name) => expiredIn([name]).length > 0;
    const steps = Array.isArray(r.steps) ? r.steps : [];
    const ingRow = (x) => h('li', { class: x.have === false ? 'no' : '' },
      h('span', {}, x.name), h('span', { class: 'amt' }, x.amount || ''), x.have === false ? h('small', {}, hasRice && isRice(x.name) ? t('cook.riceTag') : t('cook.notHave')) : isPast(x.name) ? h('small', { class: 'past' }, t('cook.pastTag')) : null);
    // 전에 만든 적이 있으면 버튼 아래에 몇 번, 별점 몇 개였는지
    const before = h('p', { class: 'hint done-before' });
    logsFor(r.title || dish?.name).then((ls) => {
      if (!ls.length) return;
      const st = ls.find((x) => x.stars);
      before.replaceChildren(h('a', { href: '#log' }, t('cook.doneBefore', { n: ls.length, stars: st ? starText(st.stars) : '' })));
    }).catch(() => {});
    fill(root,
      h('section', { class: 'card recipe' },
        round > 1 ? h('p', { class: 'badge' }, t('cook.revised', { n: round })) : null,
        dish && cuisineOf(dish) ? h('span', { class: 'cuisine' }, cuisineOf(dish)) : null,
        h('h2', { class: 'recipe-title' }, r.title || dish?.name || ''),
        dish?.why ? h('p', { class: 'dish-why' }, dish.why) : null,
        h('p', { class: 'hint' }, [r.servings ? t('cook.servings', { n: r.servings }) : null, r.minutes ? t('cook.minutes', { n: r.minutes }) : null].filter(Boolean).join(' · ')),
        toolsBlock(r.tools),
        pastWarn(past),
        h('h3', {}, t('cook.ingredients')),
        h('ul', { class: 'ing-list' }, ings.filter((x) => !x.seasoning).map(ingRow)),
        ings.some((x) => x.seasoning) ? [h('h3', {}, t('cook.seasonings')), h('ul', { class: 'ing-list' }, ings.filter((x) => x.seasoning).map(ingRow))] : null,
        h('h3', {}, t('cook.steps')),
        h('ol', { class: 'step-list' }, steps.map((s) => h('li', {}, String(s).replace(/^\s*\d+[.)]\s*/, '')))),
        (r.substitutes || []).length ? [h('h3', {}, t('cook.substitutes')), h('ul', { class: 'tip-list' }, r.substitutes.map((x) => h('li', {}, x)))] : null,
        (r.tips || []).length ? [h('h3', {}, t('cook.tips')), h('ul', { class: 'tip-list' }, r.tips.map((x) => h('li', {}, x)))] : null,
        sourcesBlock(r, dish?.name)
      ),
      // 내 요리 기록 (D59): 다 만들면 사진·별점·리뷰를 레시피와 함께 남긴다 (AI 안 씀)
      h('button', { class: 'btn primary wide done-btn', onclick: () => {
        const d = dish || savedDish;
        fill(root, logForm({
          title: r.title || d?.name || '', cuisine: d ? cuisineOf(d) : '', color: d ? cuisineColor(d) : '',
          recipe: r, savedId: savedId || null,
          onCancel: () => drawRecipe(r, { dish, savedId, savedDish, round }),
          onSaved: (rec) => { sessionStorage.setItem('logOpen', rec.id); location.hash = '#log'; }
        }));
      } }, icon('camera', 22), t('cook.done')),
      before,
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

  // 홈의 '지난 추천'에서 왔으면 바로 추천 목록을 연다
  if (sessionStorage.getItem('cookOpen') === 'dishes' && state.dishes?.length) { sessionStorage.removeItem('cookOpen'); drawDishes(state.dishes); }
  else drawMain();
  return root;
}
