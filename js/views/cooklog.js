// 내 요리 기록 (D59): 다 만든 요리의 사진·별점·짧은 리뷰를 레시피·날짜·주방과 함께 모아 둔다.
// AI는 쓰지 않는다(사용량·비용 없음). 모두 이 휴대폰 안(IndexedDB)에만 저장된다.
// 기록은 'ratings' 표에, 큰 사진은 한 장씩 따로(store.js의 putPhoto) 둔다. 목록에는 작은 사진만 읽는다.
import { h, fill, toast } from '../ui.js';
import { t } from '../i18n/index.js';
import { getAll, put, remove, newId, putPhoto, getPhoto, removePhoto } from '../store.js';
import { currentPlace } from '../places.js';
import { today } from '../date.js';
import { icon } from '../icons.js';

const STORE = 'ratings';
const MAX_PHOTOS = 4;
const FULL = 1280;  // 큰 사진: 긴 변 1280px (휴대폰 화면에서 선명, 한 장 0.2~0.4MB 정도)
const THUMB = 400;  // 목록용 작은 사진 (한 장 0.03MB 정도)

export async function allLogs() {
  return (await getAll(STORE)).filter((x) => x.kind === 'cooked')
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
}
export async function logsFor(title) {
  const key = String(title || '').replace(/\s+/g, '');
  return (await allLogs()).filter((x) => String(x.title || '').replace(/\s+/g, '') === key);
}

// ── 사진 ──
// D36 교훈: 아이폰에서 고른 파일은 주소만 저장되면 나중에 사라지므로, 먼저 내용을 복사한다.
async function shrink(blob, max, quality) {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  if (bitmap.close) bitmap.close();
  const out = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
  if (!out) throw new Error('toBlob');
  return { type: 'image/jpeg', data: await out.arrayBuffer() };
}
async function makePhoto(file) {
  const copy = new Blob([await file.arrayBuffer()], { type: file.type || 'image/jpeg' });
  return { full: await shrink(copy, FULL, 0.82), thumb: await shrink(copy, THUMB, 0.75) };
}
const urls = new Map();
function urlOf(p) {
  if (!p || !p.data) return '';
  if (!urls.has(p.data)) urls.set(p.data, URL.createObjectURL(new Blob([p.data], { type: p.type || 'image/jpeg' })));
  return urls.get(p.data);
}

// ── 작은 조각들 ──
export const starText = (n) => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '');
function dateText(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return date || '';
  const [y, m, d] = date.split('-').map(Number);
  const w = t('home.weekdays').split(',')[new Date(y, m - 1, d).getDay()];
  return t('log.dateText', { m, d, w });
}
function starInput(value, onChange) {
  const row = h('div', { class: 'star-input', role: 'group', 'aria-label': t('log.starsLabel') });
  const draw = () => fill(row, [1, 2, 3, 4, 5].map((n) => h('button', {
    type: 'button', class: `star${n <= value ? ' on' : ''}`, 'aria-label': t('log.starN', { n }),
    onclick: () => { value = value === n ? 0 : n; onChange(value); draw(); }
  }, '★')));
  draw();
  return row;
}

// ── 기록 남기기·고치기 화면 ──
// 레시피 화면의 "다 만들었어요"에서 열린다 (요리 탭 안). 고치기는 기록 화면에서.
export function logForm({ title, cuisine = '', color = '', recipe = null, savedId = null, existing = null, onCancel, onSaved }) {
  let stars = existing?.stars || 0;
  const photos = existing ? (existing.photos || []).map((p) => ({ ...p })) : [];
  const fresh = new Map(); // 이번에 더한 사진 id → 큰 사진
  const gone = [];         // 이번에 뺀(이미 저장돼 있던) 사진 id

  const grid = h('div', { class: 'log-photos' });
  const busy = h('p', { class: 'hint log-busy' });
  const addRow = h('div', { class: 'compare-row log-add' });
  const pick = (camera) => {
    const input = h('input', { type: 'file', accept: 'image/*', style: 'display:none' });
    if (camera) input.setAttribute('capture', 'environment'); else input.multiple = true;
    input.addEventListener('change', async () => {
      const files = [...(input.files || [])].slice(0, MAX_PHOTOS - photos.length);
      input.remove();
      if (!files.length) return;
      busy.textContent = t('log.photoWorking');
      for (const f of files) {
        try {
          const { full, thumb } = await makePhoto(f);
          const id = newId();
          fresh.set(id, full);
          photos.push({ id, thumb });
        } catch (_) { toast(t('log.photoFail')); }
        drawPhotos();
      }
      busy.textContent = '';
    });
    document.body.append(input);
    input.click();
  };
  const drawPhotos = () => {
    fill(grid, photos.map((p, i) => h('div', { class: 'log-thumb' },
      h('img', { src: urlOf(p.thumb), alt: '' }),
      h('button', { type: 'button', class: 'thumb-x', 'aria-label': t('log.photoRemove'), onclick: () => {
        photos.splice(i, 1);
        if (fresh.has(p.id)) fresh.delete(p.id); else gone.push(p.id);
        drawPhotos();
      } }, '×'))));
    grid.hidden = !photos.length;
    addRow.hidden = photos.length >= MAX_PHOTOS;
  };
  fill(addRow,
    h('button', { type: 'button', class: 'btn ghost icon-btn', onclick: () => pick(true) }, icon('camera', 22), t('log.takePhoto')),
    h('button', { type: 'button', class: 'btn ghost icon-btn', onclick: () => pick(false) }, icon('album', 22), t('log.pickPhoto')));
  drawPhotos();

  const review = h('textarea', { class: 'input', rows: 3, placeholder: t('log.reviewPh'), value: existing?.review || '' });
  const dateInput = h('input', { class: 'input', type: 'date', value: existing?.date || today(), max: today() });
  const saveBtn = h('button', { class: 'btn primary wide', onclick: async () => {
    saveBtn.disabled = true;
    try {
      for (const [id, full] of fresh) await putPhoto(id, full);
      const place = currentPlace();
      const rec = existing ? { ...existing } : {
        id: newId(), kind: 'cooked', createdAt: Date.now(), title, cuisine, color, recipe, savedId,
        place: place?.id || null, placeName: place?.name || ''
      };
      Object.assign(rec, { date: dateInput.value || today(), stars, review: review.value.trim(), photos, updatedAt: Date.now() });
      await put(STORE, rec);
      for (const id of gone) await removePhoto(id);
      toast(t(existing ? 'log.updatedToast' : 'log.savedToast'));
      onSaved(rec);
    } catch (_) {
      saveBtn.disabled = false;
      toast(t('log.saveFail'));
    }
  } }, existing ? t('log.update') : t('log.save'));

  window.scrollTo(0, 0);
  return h('div', { class: 'log-form' },
    h('section', { class: 'card' },
      h('p', { class: 'hint log-kicker' }, existing ? t('log.editTitle') : t('log.formTitle')),
      h('h2', { class: 'recipe-title' }, title),
      h('p', { class: 'field-label' }, t('log.photoLabel')),
      grid, busy, addRow,
      h('p', { class: 'hint' }, t('log.photoHint', { n: MAX_PHOTOS })),
      h('p', { class: 'field-label' }, t('log.starsLabel')),
      starInput(stars, (v) => { stars = v; }),
      h('p', { class: 'field-label' }, t('log.reviewLabel')),
      review,
      h('p', { class: 'hint' }, t('log.reviewHint')),
      h('p', { class: 'field-label' }, t('log.dateLabel')),
      dateInput
    ),
    saveBtn,
    h('button', { class: 'btn ghost wide', onclick: onCancel }, t('log.cancel'))
  );
}

// 기록에 함께 저장된 레시피 (읽기만)
function recipeBlock(r) {
  if (!r) return null;
  const ings = (Array.isArray(r.ingredients) ? r.ingredients : []).filter(Boolean);
  const steps = Array.isArray(r.steps) ? r.steps : [];
  const list = (title, items) => (items || []).length ? [h('h3', {}, title), h('ul', { class: 'tip-list' }, items.map((x) => h('li', {}, x)))] : null;
  return h('details', { class: 'card log-recipe' },
    h('summary', {}, t('log.showRecipe')),
    h('p', { class: 'hint' }, [r.servings ? t('cook.servings', { n: r.servings }) : null, r.minutes ? t('cook.minutes', { n: r.minutes }) : null].filter(Boolean).join(' · ')),
    h('h3', {}, t('cook.ingredients')),
    h('ul', { class: 'ing-list' }, ings.map((x) => h('li', {}, h('span', {}, x.name), h('span', { class: 'amt' }, x.amount || '')))),
    h('h3', {}, t('cook.steps')),
    h('ol', { class: 'step-list' }, steps.map((s) => h('li', {}, String(s).replace(/^\s*\d+[.)]\s*/, '')))),
    list(t('cook.substitutes'), r.substitutes),
    list(t('cook.tips'), r.tips));
}

// ── 기록 모음 화면 (#log) ──
export async function render() {
  const root = h('div', { class: 'cooklog' });

  const drawList = async () => {
    const logs = await allLogs();
    const storage = h('p', { class: 'hint log-storage' }, t('log.storageNote'));
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then((e) => {
        if (e && e.usage) storage.textContent = `${t('log.storageNote')} ${t('log.storageUsed', { mb: Math.max(1, Math.round(e.usage / 1048576)) })}`;
      }).catch(() => {});
    }
    fill(root,
      logs.length
        ? h('p', { class: 'intro' }, t('log.count', { n: logs.length }))
        : h('section', { class: 'card log-empty' }, icon('camera', 34, 'ic'), h('h2', {}, t('log.emptyTitle')), h('p', { class: 'hint' }, t('log.empty')),
          h('a', { class: 'btn primary wide link-btn', href: '#cook' }, t('log.goCook'))),
      logs.length ? h('div', { class: 'grid2 log-grid' }, logs.map((x) => h('button', { class: 'log-tile', onclick: () => drawDetail(x), style: `--tint:${x.color || '#B9A797'}` },
        x.photos?.length
          ? h('span', { class: 'log-pic' }, h('img', { src: urlOf(x.photos[0].thumb), alt: '' }), x.photos.length > 1 ? h('span', { class: 'log-more' }, `+${x.photos.length - 1}`) : null)
          : h('span', { class: 'log-pic none' }, icon('cook', 32)),
        h('span', { class: 'log-info' },
          h('strong', { class: 't' }, x.title),
          x.stars ? h('span', { class: 'log-stars' }, starText(x.stars)) : null,
          h('span', { class: 's' }, [dateText(x.date), x.placeName].filter(Boolean).join(' · ')))))) : null,
      storage
    );
    window.scrollTo(0, 0);
  };

  const drawDetail = async (rec) => {
    const strip = h('div', { class: 'log-strip' }, (rec.photos || []).map((p) => {
      const img = h('img', { src: urlOf(p.thumb), alt: '' });
      getPhoto(p.id).then((full) => { if (full) img.src = urlOf(full); }).catch(() => {});
      return img;
    }));
    fill(root,
      rec.photos?.length ? strip : null,
      h('section', { class: 'card' },
        rec.cuisine ? h('span', { class: 'cuisine' }, rec.cuisine) : null,
        h('h2', { class: 'recipe-title' }, rec.title),
        rec.stars ? h('p', { class: 'log-stars big' }, starText(rec.stars)) : null,
        h('p', { class: 'hint' }, [t('log.madeOn', { date: dateText(rec.date) }), rec.placeName].filter(Boolean).join(' · ')),
        rec.review ? h('p', { class: 'log-review' }, rec.review) : h('p', { class: 'hint' }, t('log.noReview'))
      ),
      recipeBlock(rec.recipe),
      h('button', { class: 'btn primary wide', onclick: () => fill(root, logForm({
        title: rec.title, existing: rec,
        onCancel: () => drawDetail(rec),
        onSaved: (r) => drawDetail(r)
      })) }, t('log.edit')),
      h('button', { class: 'btn ghost wide', onclick: drawList }, t('log.backList')),
      h('button', { class: 'btn ghost wide del-text', onclick: async () => {
        const fulls = [];
        for (const p of rec.photos || []) fulls.push([p.id, await getPhoto(p.id)]);
        await remove(STORE, rec.id);
        for (const [id] of fulls) await removePhoto(id);
        toast(t('log.deleted'), { label: t('inventory.undo'), onclick: async () => {
          for (const [id, full] of fulls) if (full) await putPhoto(id, full);
          await put(STORE, rec);
          drawDetail(rec);
        } });
        drawList();
      } }, t('log.del'))
    );
    window.scrollTo(0, 0);
  };

  // 레시피 화면에서 방금 저장했으면 그 기록을 바로 연다
  const openId = sessionStorage.getItem('logOpen');
  sessionStorage.removeItem('logOpen');
  const rec = openId ? (await allLogs()).find((x) => x.id === openId) : null;
  if (rec) await drawDetail(rec); else await drawList();
  return root;
}
