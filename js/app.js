// 앱 시작점: 언어 불러오기, 아래 탭 만들기, 화면 바꾸기, 서비스 워커 등록.
import { h } from './ui.js';
import { t, setLanguage } from './i18n/index.js';
import { getSetting, requestPersistence } from './store.js';
import { DEFAULT_SETTINGS } from './defaults.js';
import { movePantryToInventory, koreanToolNames } from './migrate.js';
import * as placeholder from './views/placeholder.js';
import * as kitchen from './views/kitchen.js';
import * as settings from './views/settings.js';
import * as fridge from './views/fridge.js';
import * as inventory from './views/inventory.js';
import * as cook from './views/cook.js';

const TABS = [
  { id: 'fridge', icon: '📥', view: () => fridge.render() },
  { id: 'inventory', icon: '📋', view: () => inventory.render() },
  { id: 'cook', icon: '🍳', view: () => cook.render() },
  { id: 'kitchen', icon: '🧂', view: () => kitchen.render() },
  { id: 'settings', icon: '⚙️', view: () => settings.render({ rerender: show }) }
];

function currentTab() {
  const id = location.hash.replace('#', '');
  return TABS.find((tab) => tab.id === id) || TABS[0];
}

function drawTabbar(active) {
  document.getElementById('tabbar').replaceChildren(
    ...TABS.map((tab) => h('a', {
      href: `#${tab.id}`,
      class: `tab${tab.id === active.id ? ' active' : ''}`,
      'aria-current': tab.id === active.id ? 'page' : null
    }, h('span', { class: 'tab-icon', 'aria-hidden': 'true' }, tab.icon), h('span', { class: 'tab-label' }, t(`tabs.${tab.id}`))))
  );
}

async function show() {
  const tab = currentTab();
  drawTabbar(tab);
  document.getElementById('screen-title').textContent = tab.id === 'fridge' ? t('app.name') : t(`tabs.${tab.id}`);
  document.title = t('app.name');
  const view = document.getElementById('view');
  view.replaceChildren(await tab.view());
  view.scrollTop = 0;
}

async function start() {
  window.__jipbapStarted = true; // index.html의 '시작 확인'이 이걸 본다
  const s = await getSetting('app', DEFAULT_SETTINGS);
  await setLanguage(s.language);
  try { await movePantryToInventory(); await koreanToolNames(); } catch (_) { /* 옮기기에 실패해도 앱은 그대로 연다 */ }
  window.addEventListener('hashchange', show);
  await show();
  requestPersistence();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}

start();
