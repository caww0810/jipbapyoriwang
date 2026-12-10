// 저장된 데이터를 새 방식에 맞게 옮기는 곳. 지우지 않고 옮기기만 한다.
import { getSetting, setSetting, getAll, put, newId } from './store.js';
import { DEFAULT_KITCHEN } from './defaults.js';
import { sameKey } from './names.js';
import { today } from './date.js';

// D40: 양념·소스·오일 같은 소모품은 '내 주방'이 아니라 '재고'에서 남은 양·기한을 관리한다.
// 내 주방에 들어 있던 양념(pantry)을 재고(종류: 양념, 보관: 실온)로 옮기고 내 주방에서는 비운다.
export async function movePantryToInventory() {
  const kitchen = await getSetting('kitchen', DEFAULT_KITCHEN);
  const names = (kitchen.pantry || []).filter(Boolean);
  if (!names.length) return 0;
  const inventory = await getAll('inventory');
  let moved = 0;
  for (const name of names) {
    if (inventory.some((x) => sameKey(x.name) === sameKey(name))) continue; // 이미 재고에 있으면 그대로
    const record = {
      id: newId(), name, quantity: '', grams: null, kind: 'seasoning', storage: 'room',
      expiry: '', expirySource: 'manual', source: null, giver: '', addedDate: today(),
      status: 'have', updatedAt: Date.now()
    };
    await put('inventory', record);
    inventory.push(record);
    moved++;
  }
  kitchen.pantry = [];
  await setSetting('kitchen', kitchen);
  return moved;
}

// D44: 한국에서 쓰는 이름으로. "코코트" → "꼬꼬떼" (스타우브). 내 주방 도구 이름만 바꾼다.
export async function koreanToolNames() {
  const kitchen = await getSetting('kitchen', DEFAULT_KITCHEN);
  const fixed = (kitchen.tools || []).map((x) => x.replace(/코코트/g, '꼬꼬떼'));
  const unique = [...new Set(fixed)];
  if (unique.join('|') === (kitchen.tools || []).join('|')) return;
  kitchen.tools = unique;
  await setSetting('kitchen', kitchen);
}

// D60: 레시피 규칙 메모의 'g·ml' 줄을 새 규칙(주재료만 g·ml, 양념은 큰술·작은술, 감칠맛, 도구 크기)으로 바꾼다.
// 제임스님이 직접 고친 문구는 건드리지 않고, 처음 기본값 그대로인 줄만 바꾼다. 모든 주방에 적용.
const OLD_UNIT_RULE = '고체는 g, 액체는 ml. 개수로 세는 재료는 "양파 1/2개 (100g)"처럼 함께 적기';
export async function seasoningSpoonRule(placeIds) {
  const newLines = DEFAULT_KITCHEN.rules.split('\n');
  const at = newLines.findIndex((x) => x.startsWith('주재료는'));
  const replacement = newLines.slice(at, at + 4).join('\n');
  for (const id of placeIds) {
    const kitchen = await getSetting('kitchen', DEFAULT_KITCHEN, id);
    if (!kitchen.rules || !kitchen.rules.includes(OLD_UNIT_RULE)) continue;
    kitchen.rules = kitchen.rules.replace(OLD_UNIT_RULE, replacement);
    await setSetting('kitchen', kitchen, id);
  }
}
