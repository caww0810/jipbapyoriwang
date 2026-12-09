// 날짜 도우미 (기기 시간대 기준).
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// 소비기한까지 남은 날 (지났으면 음수). 날짜가 없으면 null.
export function daysLeft(date) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [y, m, d] = date.split('-').map(Number);
  const now = new Date();
  const a = Date.UTC(y, m - 1, d);
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a - b) / 86400000);
}

// 재고 항목의 기한 계산용 남은 날 (D47). 냉동 보관 중이면 기한을 따지지 않는다(null).
// 냉장으로 산 고기를 얼려 두면 겉에 적힌 기한이 지나도 상한 것이 아니기 때문.
export function itemDays(item) {
  if (!item || item.storage === 'freezer') return null;
  return daysLeft(item.expiry);
}

// 'YYYY-MM-DD' → 'M/D'
export const shortDate = (date) => (date ? date.slice(5).replace(/^0/, '').replace('-0', '-').replace('-', '/') : '');
