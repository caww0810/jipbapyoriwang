// 재고 탭: 검색 + 분류 버튼 + 소비기한 가까운 순 목록. 줄을 누르면 펼쳐서 "반 남음·조금 남음·다 씀"과 양·기한·보관을 바로 고친다 (D28).
import { h, fill, toast } from '../ui.js';
import { t } from '../i18n/index.js';
import { getAll, put, remove } from '../store.js';
import { itemDays, today, shortDate } from '../date.js';

const FILTERS = ['all', 'soon', 'fridge', 'freezer', 'room', 'dish', 'seasoning'];
const STORAGES = ['fridge', 'freezer', 'room'];

// 한글 초성 검색: "ㄷㅂ" 로 "두부"를 찾는다.
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
function initials(text) {
  return [...text].map((c) => {
    const code = c.charCodeAt(0) - 0xac00;
    return code >= 0 && code < 11172 ? CHO[Math.floor(code / 588)] : c;
  }).join('');
}
function matches(item, q) {
  if (!q) return true;
  const target = `${item.name} ${item.quantity || ''} ${item.giver || ''}`.replace(/\s/g, '').toLowerCase();
  const query = q.replace(/\s/g, '').toLowerCase();
  if (target.includes(query)) return true;
  return /^[ㄱ-ㅎ]+$/.test(query) && initials(target).includes(query);
}

export async function render() {
  const root = h('div', {});
  let filter = 'all';
  let query = '';
  let openId = null;
  let all = [];

  const search = h('input', {
    class: 'input search', type: 'search', placeholder: t('inventory.searchPlaceholder'),
    enterKeyHint: 'search', autocomplete: 'off',
    oninput: (e) => { query = e.target.value.trim(); drawList(); }
  });
  const clearBtn = h('button', { class: 'search-clear', 'aria-label': t('inventory.clear'), onclick: () => { search.value = ''; query = ''; drawList(); search.focus(); } }, '×');
  const filterBar = h('div', { class: 'filters' });
  const listBox = h('div', {});
  const countLine = h('p', { class: 'hint pad count-line' });

  const pass = (x) => {
    if (filter === 'soon') { const d = itemDays(x); return d != null && d <= 3; }
    if (filter === 'dish') return x.kind === 'dish';
    if (filter === 'seasoning') return x.kind === 'seasoning';
    return filter === 'all' || x.storage === filter;
  };

  const counts = () => Object.fromEntries(FILTERS.map((f) => {
    const keep = filter; filter = f;
    const n = all.filter(pass).length;
    filter = keep;
    return [f, n];
  }));

  const drawFilterBar = () => {
    const c = counts();
    fill(filterBar, FILTERS.map((f) => h('button', {
      class: `filter${f === filter ? ' active' : ''}${f === 'soon' && c.soon ? ' warn' : ''}`,
      onclick: () => { filter = f; drawFilterBar(); drawList(); }
    }, `${t(`inventory.filter.${f}`)} ${c[f]}`)));
  };

  const drawList = () => {
    clearBtn.hidden = !query;
    const list = all.filter((x) => pass(x) && matches(x, query))
      .sort((a, b) => (itemDays(a) ?? 99999) - (itemDays(b) ?? 99999) || a.name.localeCompare(b.name));
    countLine.textContent = query || filter !== 'all' ? t('inventory.found', { count: list.length }) : '';
    fill(listBox,
      !all.length ? h('div', { class: 'placeholder' },
        h('p', { class: 'placeholder-text' }, t('inventory.empty')),
        h('a', { class: 'btn primary link-btn', href: '#fridge' }, t('inventory.goAdd')))
      : list.length ? grouped(list)
      : h('p', { class: 'hint pad' }, t('inventory.noMatch'))
    );
  };

  // 전체 보기: 맨 위에 '곧 써야 해요' 카드를 옆으로, 아래는 냉장·냉동·실온으로 묶어 (D54)
  const grouped = (list) => {
    if (filter !== 'all' || query) return h('div', { class: 'group inv-list' }, list.map(row));
    const soon = list.filter((x) => { const d = itemDays(x); return x.kind !== 'seasoning' && d != null && d <= 3; });
    const dText = (x) => { const d = itemDays(x); return d < 0 ? t('inventory.past', { n: -d }) : d === 0 ? t('inventory.today') : t('inventory.dday', { n: d }); };
    return h('div', {},
      soon.length ? [
        h('h3', { class: 'sec-title' }, t('home.soonTitle', { n: soon.length })),
        h('div', { class: 'strip' }, soon.map((x) => h('button', { class: 'soon-card', onclick: () => { openId = x.id; drawList(); document.getElementById(`inv-${x.id}`)?.scrollIntoView({ block: 'center' }); } },
          h('strong', {}, x.name), h('small', {}, x.quantity || ''),
          h('span', { class: `pill ${itemDays(x) < 0 ? 'past' : 'soon'}` }, dText(x)))))
      ] : null,
      STORAGES.map((s) => {
        const rows = list.filter((x) => (STORAGES.includes(x.storage) ? x.storage : 'fridge') === s);
        return rows.length ? [h('h3', { class: 'sec-title' }, `${t(`storage.${s}`)} ${rows.length}`), h('div', { class: 'group inv-list' }, rows.map(row))] : null;
      }).flat()
    );
  };

  const reload = async () => { all = await getAll('inventory'); drawFilterBar(); drawList(); };

  const update = async (item, changes, message) => {
    Object.assign(item, changes, { updatedAt: Date.now() });
    await put('inventory', item);
    if (message) toast(message);
    drawFilterBar(); drawList();
  };

  const useUp = async (item) => {
    await remove('inventory', item.id);
    all = all.filter((x) => x.id !== item.id);
    openId = null;
    drawFilterBar(); drawList();
    toast(t('inventory.removed', { name: item.name }), {
      label: t('inventory.undo'),
      onclick: async () => { await put('inventory', item); await reload(); }
    });
  };

  const row = (item) => {
    const d = itemDays(item);
    const level = d == null ? '' : d < 0 ? 'past' : d <= 3 ? 'soon' : '';
    const frozen = item.storage === 'freezer';
    const dText = frozen ? (item.frozenAt ? t('inventory.frozenSince', { date: shortDate(item.frozenAt) }) : t('inventory.frozen'))
      : d == null ? t('inventory.noDate') : d < 0 ? t('inventory.past', { n: -d }) : d === 0 ? t('inventory.today') : t('inventory.dday', { n: d });
    const sub = [
      item.quantity,
      item.left && item.left !== 'full' ? t(`inventory.left.${item.left}`) : null,
      t(`storage.${item.storage}`),
      item.kind === 'dish' ? t('fridge.dish') : item.kind === 'seasoning' ? t('fridge.seasoning') : null,
      item.source === 'received' ? t('fridge.received', { giver: item.giver || '' }).trim() : null
    ].filter(Boolean).join(' · ');
    const open = openId === item.id;
    const toggle = () => { openId = open ? null : item.id; drawList(); };

    const editor = open ? h('div', { class: 'inv-editor' },
      h('div', { class: 'quick' },
        ['full', 'half', 'little'].map((k) => h('button', {
          class: `btn small${(item.left || 'full') === k ? ' primary' : ''}`,
          onclick: () => update(item, { left: k }, t('inventory.leftSaved', { name: item.name, left: t(`inventory.left.${k}`) }))
        }, t(`inventory.left.${k}`))),
        h('button', { class: 'btn small danger', onclick: () => useUp(item) }, t('inventory.used'))
      ),
      h('div', { class: 'row-editor' },
        h('label', { class: 'span2' }, h('span', {}, t('fridge.quantity')),
          h('input', { class: 'input', value: item.quantity || '', onchange: (e) => update(item, { quantity: e.target.value.trim() }, t('kitchen.saved')) })),
        h('label', {}, h('span', {}, t('fridge.storage')),
          h('select', { class: 'input', onchange: (e) => {
            const storage = e.target.value;
            // 냉동으로 옮기면 얼린 날(오늘)을 적고, 냉동에서 꺼내면 지운다 (D47)
            const frozenAt = storage === 'freezer' ? (item.frozenAt || today()) : '';
            update(item, { storage, frozenAt }, storage === 'freezer' ? t('inventory.frozenSaved') : t('kitchen.saved'));
            drawList();
          } },
            STORAGES.map((s) => h('option', { value: s, selected: s === item.storage }, t(`storage.${s}`))))),
        item.storage === 'freezer'
          ? h('label', {}, h('span', {}, t('inventory.frozenAt')),
              h('input', { class: 'input date', type: 'date', value: item.frozenAt || '', onchange: (e) => update(item, { frozenAt: e.target.value }, t('kitchen.saved')) }))
          : h('label', {}, h('span', {}, t('fridge.expiry')),
              h('input', { class: 'input date', type: 'date', value: item.expiry || '', onchange: (e) => update(item, { expiry: e.target.value, expirySource: 'manual' }, t('kitchen.saved')) })),
        item.storage === 'freezer' ? h('p', { class: 'hint span2' }, t('inventory.frozenHint')) : null
      )
    ) : null;

    return h('div', { class: `inv-item ${level}${open ? ' open' : ''}`, id: `inv-${item.id}` },
      h('div', { class: 'inv-line', onclick: toggle },
        h('div', { class: 'inv-main' }, h('strong', {}, item.name), h('small', {}, sub)),
        h('span', { class: `dday pill ${level}${frozen ? ' frozen' : ''}` }, dText),
        h('span', { class: 'chev', 'aria-hidden': 'true' }, open ? '▴' : '▾')),
      editor
    );
  };

  fill(root,
    h('div', { class: 'search-bar' }, h('div', { class: 'search-wrap' }, search, clearBtn), filterBar),
    countLine,
    listBox
  );
  await reload();
  return root;
}
