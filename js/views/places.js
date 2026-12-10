// 주방 탭 줄 (D58): 엑셀 시트 탭처럼 주방 이름이 옆으로 나란히, 마지막에 "+".
// 다른 주방을 누르면 바꾸고, 지금 주방을 한 번 더 누르면 이름 바꾸기·지우기.
// 오랜만에 온 주방이면 '다시 찍기' 안내 상자(staleBox)를 홈·요리 화면 위에 보여 준다.
import { h, fill, toast } from '../ui.js';
import { t } from '../i18n/index.js';
import { getAll, put } from '../store.js';
import { placeList, currentPlace, switchPlace, addPlace, renamePlace, deletePlace, restorePlace, staleInfo, clearStale, clearOldFoods } from '../places.js';

// onChange: 주방이 바뀌거나 이름이 바뀌면 화면을 다시 그린다
export function placeTabs(onChange) {
  const root = h('div', { class: 'place-bar' });
  let mode = null; // null | 'add' | 'edit' | 'delete'

  const draw = async () => {
    const cur = currentPlace();
    const tabs = h('div', { class: 'place-tabs', role: 'tablist' },
      placeList().map((p) => h('button', {
        class: `place-tab${p.id === cur.id ? ' active' : ''}`, role: 'tab', 'aria-selected': p.id === cur.id ? 'true' : 'false',
        onclick: async () => {
          if (p.id === cur.id) { mode = mode === 'edit' ? null : 'edit'; draw(); return; }
          mode = null; await switchPlace(p.id); onChange();
        }
      }, p.name)),
      mode === 'add' ? null : h('button', { class: 'place-tab plus', 'aria-label': t('places.add'), onclick: () => { mode = 'add'; draw(); } }, '+'));

    let panel = null;
    if (mode === 'add') {
      const input = h('input', { class: 'input', placeholder: t('places.namePh'), enterkeyhint: 'done' });
      const ok = async () => {
        const name = input.value.trim();
        if (!name) { input.focus(); return; }
        mode = null; await addPlace(name); toast(t('places.added', { name })); onChange();
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
      setTimeout(() => input.focus(), 0);
      panel = h('div', { class: 'place-panel' }, h('div', { class: 'row' }, input,
        h('button', { class: 'btn primary', onclick: ok }, t('places.ok'))),
        h('button', { class: 'btn ghost wide', onclick: () => { mode = null; draw(); } }, t('capture.cancel')));
    } else if (mode === 'edit') {
      const input = h('input', { class: 'input', value: cur.name, enterkeyhint: 'done' });
      const ok = async () => { await renamePlace(cur.id, input.value); mode = null; toast(t('places.renamed')); onChange(); };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
      panel = h('div', { class: 'place-panel' },
        h('p', { class: 'field-label' }, t('places.rename')),
        h('div', { class: 'row' }, input, h('button', { class: 'btn primary', onclick: ok }, t('places.save'))),
        h('div', { class: 'row' },
          h('button', { class: 'btn ghost', style: 'flex:1', onclick: () => { mode = null; draw(); } }, t('places.close')),
          h('button', {
            class: 'btn ghost del-text', style: 'flex:1',
            onclick: () => { if (placeList().length < 2) { toast(t('places.lastOne')); return; } mode = 'delete'; draw(); }
          }, t('places.del'))));
    } else if (mode === 'delete') {
      const n = (await getAll('inventory')).length;
      panel = h('div', { class: 'place-panel warn' },
        h('p', {}, t('places.delConfirm', { name: cur.name, n })),
        h('div', { class: 'row' },
          h('button', { class: 'btn ghost', style: 'flex:1', onclick: () => { mode = 'edit'; draw(); } }, t('capture.cancel')),
          h('button', {
            class: 'btn danger', style: 'flex:1',
            onclick: async () => {
              mode = null;
              const backup = await deletePlace(cur.id);
              toast(t('places.deleted', { name: cur.name }), { label: t('inventory.undo'), onclick: async () => { await restorePlace(backup); onChange(); } });
              onChange();
            }
          }, t('places.delYes'))));
    }
    fill(root, tabs, panel);
    tabs.querySelector('.active')?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
  };
  draw();
  return root;
}

// 오랜만에 온 주방: 재료를 다시 찍자고 먼저 안내 (D58)
export function staleBox(onChange) {
  const s = staleInfo();
  if (!s) return null;
  return h('section', { class: 'stale-box' },
    h('strong', {}, t('places.staleTitle', { days: s.days })),
    h('p', {}, t('places.staleText')),
    h('a', { class: 'btn primary wide link-btn', href: '#fridge' }, t('places.staleRescan')),
    h('button', {
      class: 'btn ghost wide',
      onclick: async () => {
        const old = await clearOldFoods();
        toast(t('places.cleared', { n: old.length }), { label: t('inventory.undo'), onclick: async () => { for (const x of old) await put('inventory', x); onChange(); } });
        location.hash = '#fridge';
      }
    }, t('places.staleClear')),
    h('button', { class: 'btn ghost wide', onclick: () => { clearStale(); onChange(); } }, t('places.staleKeep')));
}
