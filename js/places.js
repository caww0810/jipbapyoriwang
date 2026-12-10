// 주방 여러 곳 (D58): 우리 집, 부모님 집, 동생 집, 여행 숙소처럼 주방을 여러 개 두고 골라 쓴다.
// 엑셀 시트 탭처럼 마지막 "+"로 하나씩 더하고 이름은 직접 적는다. 주방마다 재고·양념·도구·추천이 따로다.
// 오랜만에(STALE_DAYS일 이상) 들어간 주방은 "재료가 바뀌었을 수 있어요, 다시 찍어 주세요"를 먼저 보여 준다.
import { getSetting, setSetting, removeSetting, getAll, put, remove, newId, usePlace, placeId, FIRST_PLACE } from './store.js';
import { DEFAULT_KITCHEN } from './defaults.js';
import { t } from './i18n/index.js';

export const STALE_DAYS = 3;
const KEY = 'places';
const DAY = 86400000;

let places = null;   // { list: [{ id, name, visitedAt }], current }
let stale = null;    // { place, days } 이번에 들어온 주방이 오랜만이면

const blank = () => ({ list: [{ id: FIRST_PLACE, name: t('places.first'), visitedAt: Date.now() }], current: FIRST_PLACE });

async function save() { await setSetting(KEY, places); }

export function placeList() { return places ? places.list : []; }
export function currentPlace() { return places?.list.find((p) => p.id === placeId()) || places?.list[0]; }
export function staleInfo() { return stale && stale.place === placeId() ? stale : null; }
export function clearStale() { stale = null; }

// 주방에 들어설 때: 오랜만인지 보고, 들어온 시각을 적는다
async function enter(id) {
  usePlace(id);
  places.current = id;
  const p = currentPlace();
  const days = p.visitedAt ? Math.floor((Date.now() - p.visitedAt) / DAY) : 0;
  stale = null;
  if (days >= STALE_DAYS) {
    const items = (await getAll('inventory')).filter((x) => x.status !== 'used' && x.kind !== 'seasoning');
    if (items.length) stale = { place: id, days };
  }
  p.visitedAt = Date.now();
  await save();
}

// 앱을 열 때 한 번
export async function loadPlaces() {
  places = await getSetting(KEY, blank());
  if (!Array.isArray(places.list) || !places.list.length) places = blank();
  const id = places.list.some((p) => p.id === places.current) ? places.current : places.list[0].id;
  await enter(id);
}

export async function switchPlace(id) {
  if (id === placeId()) return;
  await enter(id);
}

// 새 주방: 도구·계량 도구는 비워서 시작 (그 집 도구는 넣기에서 찍으면 들어감).
// 안 먹는 것·인분·레시피 규칙은 사람을 따라가는 것이라 지금 주방 것을 그대로 가져간다.
export function blankKitchen(from = DEFAULT_KITCHEN) {
  return { ...structuredClone(DEFAULT_KITCHEN), ...structuredClone(from), tools: [], measures: [], pantry: [] };
}

export async function addPlace(name) {
  const from = await getSetting('kitchen', DEFAULT_KITCHEN, FIRST_PLACE);
  const id = `p${Date.now().toString(36)}`;
  places.list.push({ id, name: name.trim(), visitedAt: Date.now() });
  await setSetting('kitchen', blankKitchen(from), id);
  await enter(id);
  return id;
}

export async function renamePlace(id, name) {
  const p = places.list.find((x) => x.id === id);
  if (!p || !name.trim()) return;
  p.name = name.trim();
  await save();
}

// 주방 지우기: 그 주방의 재고·촬영 기록·설정을 지운다. 되돌리기용으로 지운 것을 돌려준다.
export async function deletePlace(id) {
  if (places.list.length < 2) return null;
  const idx = places.list.findIndex((x) => x.id === id);
  const place = places.list[idx];
  const backup = { place, idx, inventory: await getAll('inventory', id), scans: await getAll('scans', id), settings: {} };
  for (const name of ['kitchen', 'cookCache', 'pending']) backup.settings[name] = await getSetting(name, null, id);
  for (const x of backup.inventory) await remove('inventory', x.id);
  for (const x of backup.scans) await remove('scans', x.id);
  // 첫 주방의 설정 이름은 예전 그대로('kitchen')라서, 첫 주방을 지울 때도 같은 방식으로 지운다
  for (const name of Object.keys(backup.settings)) await removeSetting(name, id);
  places.list.splice(idx, 1);
  if (placeId() === id) await enter(places.list[Math.max(0, idx - 1)].id);
  else await save();
  return backup;
}

export async function restorePlace(backup) {
  if (!backup) return;
  for (const x of backup.inventory) await put('inventory', x);
  for (const x of backup.scans) await put('scans', x);
  for (const [name, v] of Object.entries(backup.settings)) if (v) await setSetting(name, v, backup.place.id);
  places.list.splice(backup.idx, 0, backup.place);
  await enter(backup.place.id);
}

// 오랜만에 온 주방: 예전 재료(양념 빼고)를 비우고 새로 찍기. 되돌리기용으로 지운 것을 돌려준다.
export async function clearOldFoods() {
  const old = (await getAll('inventory')).filter((x) => x.kind !== 'seasoning');
  for (const x of old) await remove('inventory', x.id);
  stale = null;
  return old;
}
