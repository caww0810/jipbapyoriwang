// 앱 시작점: 언어 불러오기, 아래 탭 만들기, 화면 바꾸기, 서비스 워커 등록.
import { h } from './ui.js';
import { t, setLanguage } from './i18n/index.js';
import { getSetting, requestPersistence, FIRST_PLACE } from './store.js';
import { loadPlaces, placeList, currentPlace } from './places.js';
import { DEFAULT_SETTINGS } from './defaults.js';
import { movePantryToInventory, koreanToolNames, seasoningSpoonRule } from './migrate.js';
import * as placeholder from './views/placeholder.js';
import * as kitchen from './views/kitchen.js';
import * as settings from './views/settings.js';
import * as fridge from './views/fridge.js';
import * as inventory from './views/inventory.js';
import * as cook from './views/cook.js';
import * as home from './views/home.js';
import * as cooklog from './views/cooklog.js';
import { icon } from './icons.js';

// 아래 탭 5개. 앱을 열면 '홈'(시작 화면). 설정은 위쪽 톱니바퀴로 (D54)
const TABS = [
  { id: 'home', view: () => home.render({ rerender: show }) },
  { id: 'fridge', view: () => fridge.render() },
  { id: 'inventory', view: () => inventory.render() },
  { id: 'cook', view: () => cook.render({ rerender: show }) },
  { id: 'kitchen', view: () => kitchen.render() }
];
const ROUTES = [...TABS, { id: 'settings', view: () => settings.render({ rerender: show }) }, { id: 'log', view: () => cooklog.render() }];

function currentTab() {
  const id = location.hash.replace('#', '');
  return ROUTES.find((tab) => tab.id === id) || TABS[0];
}

function drawTopbar(active) {
  const bar = document.querySelector('.topbar');
  let gear = bar.querySelector('.top-gear');
  if (!gear) {
    gear = h('a', { class: 'top-gear', href: '#settings', 'aria-label': t('tabs.settings') }, icon('settings', 24));
    bar.append(gear);
  }
  gear.classList.toggle('active', active.id === 'settings');
}

function drawTabbar(active) {
  document.getElementById('tabbar').replaceChildren(
    ...TABS.map((tab) => h('a', {
      href: `#${tab.id}`,
      class: `tab${tab.id === active.id ? ' active' : ''}`,
      'aria-current': tab.id === active.id ? 'page' : null
    }, icon(tab.id, 24, 'tab-icon'), h('span', { class: 'tab-label' }, t(`tabs.${tab.id}`))))
  );
}

async function show() {
  const tab = currentTab();
  drawTabbar(tab);
  drawTopbar(tab);
  // 주방이 둘 이상이면 다른 화면 제목 옆에 지금 주방 이름 (누르면 홈에서 바꾸기, D58)
  const title = document.getElementById('screen-title');
  title.replaceChildren(tab.id === 'home' ? t('app.name') : t(`tabs.${tab.id}`));
  if (!['home', 'settings', 'log'].includes(tab.id) && placeList().length > 1) {
    title.append(h('a', { class: 'title-place', href: '#home' }, currentPlace().name));
  }
  document.title = t('app.name');
  const view = document.getElementById('view');
  view.replaceChildren(await tab.view());
  view.scrollTop = 0;
}

async function start() {
  window.__jipbapStarted = true; // index.html의 '시작 확인'이 이걸 본다
  const s = await getSetting('app', DEFAULT_SETTINGS);
  await setLanguage(s.language);
  try {
    // 예전 데이터 옮기기는 첫 주방에만 해당 (첫 주방을 지웠으면 하지 않음)
    const p = await getSetting('places', {});
    if (!p.list || p.list.some((x) => x.id === FIRST_PLACE)) { await movePantryToInventory(); await koreanToolNames(); }
  } catch (_) { /* 옮기기에 실패해도 앱은 그대로 연다 */ }
  await loadPlaces();
  try { await seasoningSpoonRule(placeList().map((p) => p.id)); } catch (_) { /* 실패해도 앱은 연다 */ }
  window.addEventListener('hashchange', show);
  await show();
  requestPersistence();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}

start();
