// 기기 안 저장소 (IndexedDB). 데이터는 이 아이폰 안에만 남고 GitHub에는 올라가지 않는다.
// 표 이름은 인수인계 문서 6-4의 데이터 모델을 따른다. v0.1 뼈대에서는 settings만 쓴다.
const DB_NAME = 'jipbapyoriwang';
const DB_VERSION = 1;
const LIST_STORES = ['inventory', 'scans', 'recipes', 'ratings', 'feedback'];

let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings');
        for (const name of LIST_STORES) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function run(storeName, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const req = fn(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(req && req.result);
    tx.onerror = () => reject(tx.error);
  }));
}

// ── 주방 여러 곳 (D58) ──────────────────────────────────────────
// 우리 집·부모님 집·여행 숙소처럼 주방을 여러 개 두고, 지금 고른 주방의 것만 읽고 쓴다.
// 첫 주방(FIRST_PLACE)은 예전 데이터를 그대로 쓴다: 재고에 place가 없으면 첫 주방 것,
// 설정 이름도 그대로('kitchen'). 다른 주방은 'kitchen@주방id'처럼 따로 둔다. 그래서 옮길 데이터가 없다.
export const FIRST_PLACE = 'p1';
const PLACE_SETTINGS = ['kitchen', 'cookCache', 'pending']; // 주방마다 따로인 설정
const PLACE_LISTS = ['inventory', 'scans'];                 // 주방마다 따로인 목록 (저장한 레시피는 함께)
let currentPlace = FIRST_PLACE;

export function placeId() { return currentPlace; }
export function usePlace(id) { currentPlace = id || FIRST_PLACE; }
const settingKey = (name, place = currentPlace) => (PLACE_SETTINGS.includes(name) && place !== FIRST_PLACE ? `${name}@${place}` : name);
const inPlace = (item, place = currentPlace) => (item.place || FIRST_PLACE) === place;

// 설정 한 덩어리를 이름으로 읽고 쓴다. 없으면 기본값을 돌려준다.
export async function getSetting(name, fallback, place) {
  const value = await run('settings', 'readonly', (s) => s.get(settingKey(name, place)));
  return value === undefined ? structuredClone(fallback) : { ...structuredClone(fallback), ...value };
}

export function setSetting(name, value, place) {
  return run('settings', 'readwrite', (s) => s.put(value, settingKey(name, place)));
}

export function removeSetting(name, place) {
  return run('settings', 'readwrite', (s) => s.delete(settingKey(name, place)));
}

// 아이폰이 저장 공간이 부족할 때 앱 데이터를 지우지 않도록 요청한다 (허락 여부는 기기가 정함).
export async function requestPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch (_) { /* 지원하지 않으면 그냥 넘어간다 */ }
  return false;
}

// 목록 표(재고·촬영 기록 등) 읽기·쓰기. 재고·촬영 기록은 지금 주방 것만 (place를 주면 그 주방, 'all'이면 전부)
export function getAll(storeName, place = currentPlace) {
  return run(storeName, 'readonly', (s) => s.getAll())
    .then((list) => (list || []).filter((x) => place === 'all' || !PLACE_LISTS.includes(storeName) || inPlace(x, place)));
}

export function put(storeName, item) {
  if (PLACE_LISTS.includes(storeName) && !item.place) item = { ...item, place: currentPlace };
  return run(storeName, 'readwrite', (s) => s.put(item));
}

export function remove(storeName, id) {
  return run(storeName, 'readwrite', (s) => s.delete(id));
}

export function newId() {
  return (crypto.randomUUID && crypto.randomUUID()) || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// ── 내 요리 기록의 사진 (D59) ───────────────────────────────────
// 기록 목록은 'ratings' 표에 두고(작은 미리보기 사진만 함께), 큰 사진은 한 장씩 따로 둔다.
// 목록을 열 때 큰 사진까지 한꺼번에 읽지 않게 하려는 것. 표를 새로 만들지 않으려고(앱 저장소 구조를
// 바꾸지 않아 업데이트가 안전) 설정 표에 'photo:사진id' 이름으로 넣는다.
const photoKey = (id) => `photo:${id}`;
export function putPhoto(id, photo) { return run('settings', 'readwrite', (s) => s.put(photo, photoKey(id))); }
export function getPhoto(id) { return run('settings', 'readonly', (s) => s.get(photoKey(id))); }
export function removePhoto(id) { return run('settings', 'readwrite', (s) => s.delete(photoKey(id))); }
