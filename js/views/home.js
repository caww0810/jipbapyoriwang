// 홈(시작 화면): 인사 + 곧 써야 할 재료 + 바로 가기(요리 추천·재료 넣기) + 지난 추천 (D54).
// AI는 부르지 않는다. 기기에 있는 재고와 지난 추천만 보여 준다.
import { h } from '../ui.js';
import { t } from '../i18n/index.js';
import { getAll, getSetting } from '../store.js';
import { itemDays } from '../date.js';
import { icon } from '../icons.js';
import { cuisineColor } from './cook.js';
import { placeTabs, staleBox } from './places.js';
import { allLogs } from './cooklog.js';

function greeting(now = new Date()) {
  const hr = now.getHours();
  const part = hr < 5 ? 'night' : hr < 11 ? 'morning' : hr < 17 ? 'afternoon' : hr < 22 ? 'evening' : 'night';
  const days = t('home.weekdays').split(',');
  return { hello: t(`home.hello.${part}`), date: t('home.date', { m: now.getMonth() + 1, d: now.getDate(), w: days[now.getDay()] }) };
}

export async function render({ rerender } = {}) {
  const inventory = (await getAll('inventory')).filter((x) => x.status !== 'used');
  const soon = inventory
    .filter((x) => x.kind !== 'seasoning' && itemDays(x) != null && itemDays(x) <= 3)
    .sort((a, b) => itemDays(a) - itemDays(b));
  const cache = await getSetting('cookCache', null);
  const lastDishes = (cache?.dishes || []).slice(0, 4);
  const logs = await allLogs();
  const g = greeting();
  const dText = (x) => { const d = itemDays(x); return d < 0 ? t('inventory.past', { n: -d }) : d === 0 ? t('inventory.today') : t('inventory.dday', { n: d }); };
  const goCookList = () => { sessionStorage.setItem('cookOpen', 'dishes'); location.hash = '#cook'; };

  return h('div', { class: 'home' },
    placeTabs(rerender),
    staleBox(rerender),
    h('section', { class: 'hello' },
      h('p', { class: 'hello-date' }, g.date),
      h('h2', { class: 'hello-title' }, g.hello),
      h('p', { class: 'hello-sub' }, inventory.length
        ? t('home.summary', { n: inventory.length, soon: soon.length })
        : t('home.empty'))),

    h('div', { class: 'grid2' },
      h('a', { class: 'big-tile hero', href: inventory.length ? '#cook' : '#fridge' },
        icon(inventory.length ? 'sparkle' : 'video', 30, 'ic'),
        h('div', {}, h('div', { class: 't' }, inventory.length ? t('home.cookTitle') : t('home.addFirst')),
          h('div', { class: 's' }, inventory.length ? t('home.cookSub') : t('home.addFirstSub')))),
      h('a', { class: 'big-tile', href: '#fridge' },
        icon('fridge', 26, 'ic'),
        h('div', {}, h('div', { class: 't' }, t('home.add')), h('div', { class: 's' }, t('home.addSub')))),
      h('a', { class: 'big-tile', href: '#inventory' },
        icon('inventory', 26, 'ic'),
        h('div', {}, h('div', { class: 't' }, t('home.stock', { n: inventory.length })), h('div', { class: 's' }, t('home.stockSub')))),
      h('a', { class: 'big-tile log', href: '#log' },
        icon('camera', 26, 'ic'),
        h('div', {}, h('div', { class: 't' }, t('home.log')), h('div', { class: 's' }, logs.length ? t('home.logSub', { n: logs.length }) : t('home.logSubEmpty'))))
    ),

    soon.length ? [
      h('h3', { class: 'sec-title' }, t('home.soonTitle', { n: soon.length })),
      h('div', { class: 'strip' }, soon.slice(0, 10).map((x) => h('a', { class: 'soon-card', href: '#inventory' },
        h('strong', {}, x.name),
        h('small', {}, x.quantity || ''),
        h('span', { class: `pill ${itemDays(x) < 0 ? 'past' : 'soon'}` }, dText(x)))))
    ] : null,

    lastDishes.length ? [
      h('h3', { class: 'sec-title' }, t('home.lastTitle')),
      h('div', { class: 'grid2' }, lastDishes.map((d) => h('button', { class: 'tile', onclick: goCookList, style: `--tint:${cuisineColor(d)}` },
        d.cuisine ? h('span', { class: 'cu' }, String(d.cuisine).split(/[·,/]/)[0]) : null,
        h('span', { class: 't' }, d.name),
        h('span', { class: 's' }, [d.minutes ? t('cook.minutes', { n: d.minutes }) : null, d.level].filter(Boolean).join(' · ')))))
    ] : null
  );
}
