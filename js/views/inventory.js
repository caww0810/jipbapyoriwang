// 재고 탭: 가진 재료·반찬을 소비기한이 가까운 순서로. 지난 것은 빨강, 3일 이내는 주황.
import { h, fill, toast } from '../ui.js';
import { t } from '../i18n/index.js';
import { getAll, remove } from '../store.js';
import { daysLeft } from '../date.js';

const FILTERS = ['all', 'fridge', 'freezer', 'room'];

export async function render() {
  const root = h('div', {});
  let filter = 'all';

  const draw = async () => {
    const all = await getAll('inventory');
    const list = all
      .filter((x) => filter === 'all' || x.storage === filter)
      .sort((a, b) => (daysLeft(a.expiry) ?? 99999) - (daysLeft(b.expiry) ?? 99999) || a.name.localeCompare(b.name));

    fill(root, 
      h('div', { class: 'filters' }, FILTERS.map((f) => h('button', {
        class: `filter${f === filter ? ' active' : ''}`,
        onclick: () => { filter = f; draw(); }
      }, `${t(`storage.${f}`)} ${f === 'all' ? all.length : all.filter((x) => x.storage === f).length}`))),
      list.length ? h('div', { class: 'inv-list' }, list.map(row)) : h('div', { class: 'placeholder' },
        h('p', { class: 'placeholder-text' }, t('inventory.empty')),
        h('a', { class: 'btn primary link-btn', href: '#fridge' }, t('inventory.goAdd')))
    );
  };

  const row = (item) => {
    const d = daysLeft(item.expiry);
    const level = d == null ? '' : d < 0 ? 'past' : d <= 3 ? 'soon' : '';
    const dText = d == null ? t('inventory.noDate') : d < 0 ? t('inventory.past', { n: -d }) : d === 0 ? t('inventory.today') : t('inventory.dday', { n: d });
    const sub = [
      item.quantity,
      t(`storage.${item.storage}`),
      item.kind === 'dish' ? t('fridge.dish') : null,
      item.source === 'received' ? t('fridge.received', { giver: item.giver || '' }).trim() : null,
      item.expirySource === 'estimated' ? t('expirySource.estimated') : null
    ].filter(Boolean).join(' · ');
    return h('div', { class: `inv-item ${level}` },
      h('div', { class: 'inv-main' },
        h('strong', {}, item.name),
        h('small', {}, sub)),
      h('div', { class: 'inv-side' },
        h('span', { class: `dday ${level}` }, dText),
        h('button', {
          class: 'btn small ghost',
          onclick: async () => {
            await remove('inventory', item.id);
            toast(t('inventory.removed', { name: item.name }));
            draw();
          }
        }, t('inventory.used')))
    );
  };

  await draw();
  return root;
}
