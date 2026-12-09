// 냉장고 탭: 영상·사진(냉장고, 영수증)·글로 재료 넣기 → AI가 찾은 목록 확인·수정 → 재고에 저장.
import { h, fill, section, toast } from '../ui.js';
import { t } from '../i18n/index.js';
import { captureBox } from './capture.js';
import { analyze } from '../ai/index.js';
import { getAll, put, newId, getSetting } from '../store.js';
import { DEFAULT_SETTINGS } from '../defaults.js';
import { APP_VERSION } from '../version.js';
import { today } from '../date.js';
import * as prompt from '../prompts/scan.js';

const STORAGES = ['fridge', 'freezer', 'room'];
const isNull = (v) => v == null || /^(null|none|undefined|)$/i.test(String(v).trim());

export async function render() {
  const root = h('div', {});

  const drawMain = () => fill(root, 
    captureBox({ title: t('fridge.captureTitle'), hint: t('fridge.captureHint'), onSubmit: run }),
    h('p', { class: 'hint pad' }, t('fridge.tips'))
  );

  const run = async ({ files, text }) => {
    const isVideo = files.some((f) => f.type.startsWith('video/'));
    const msg = h('p', {}, t(isVideo ? 'fridge.workingVideo' : 'fridge.working'));
    fill(root, h('div', { class: 'working' }, h('div', { class: 'spinner', 'aria-hidden': 'true' }), msg));
    try {
      const result = await analyze({
        system: prompt.system(today()), instruction: prompt.INSTRUCTION, files, text,
        onStatus: () => { msg.textContent = t('ai.retrying'); }
      });
      const items = (Array.isArray(result.items) ? result.items : [])
        .filter((x) => x && !isNull(x.name))
        .map((x) => ({
          name: String(x.name).trim(),
          quantity: isNull(x.quantity) ? '' : String(x.quantity),
          grams: typeof x.grams === 'number' ? x.grams : null,
          kind: x.kind === 'dish' ? 'dish' : 'ingredient',
          storage: STORAGES.includes(x.storage) ? x.storage : 'fridge',
          expiry: isNull(x.expiry) ? '' : String(x.expiry).slice(0, 10),
          expirySource: ['said', 'label', 'estimated'].includes(x.expirySource) ? x.expirySource : 'estimated',
          source: x.source === 'received' ? 'received' : x.source === 'bought' ? 'bought' : null,
          giver: isNull(x.giver) ? '' : String(x.giver),
          addedDate: isNull(x.addedDate) ? today() : String(x.addedDate).slice(0, 10),
          confidence: typeof x.confidence === 'number' ? x.confidence : null,
          fromAI: true
        }));
      const engine = await getSetting('app', DEFAULT_SETTINGS);
      drawReview(items, { input: isVideo ? 'video' : files.length ? 'photo' : 'text', model: engine.geminiModel });
    } catch (e) {
      drawError(e);
    }
  };

  const drawError = (e) => {
    const map = { nokey: 'ai.noKey', badkey: 'ai.badKey', offline: 'ai.offline', toobig: 'ai.tooBig', busy: 'ai.busy', quota: 'ai.quota' };
    fill(root, h('div', { class: 'working' },
      h('p', { class: 'status error' }, map[e.kind] ? t(map[e.kind]) : t('ai.fail', { message: e.message })),
      e.kind === 'nokey' || e.kind === 'badkey' ? h('a', { class: 'btn primary wide link-btn', href: '#settings' }, t('ai.goSettings')) : null,
      h('button', { class: 'btn ghost wide', onclick: drawMain }, t('fridge.back'))
    ));
  };

  // 확인·수정 화면
  const drawReview = (items, meta) => {
    const found = items.map((x) => x.name);
    const rows = [];
    const list = h('div', { class: 'review-list' });

    const addRow = (item) => {
      const check = h('input', { type: 'checkbox', checked: true, 'aria-label': t('fridge.include') });
      const name = h('input', { class: 'input', value: item.name, placeholder: t('fridge.name') });
      const qty = h('input', { class: 'input', value: item.quantity, placeholder: t('fridge.quantity') });
      const storage = h('select', { class: 'input' }, STORAGES.map((s) => h('option', { value: s, selected: s === item.storage }, t(`storage.${s}`))));
      const expiry = h('input', { class: 'input', type: 'date', value: item.expiry });
      const tags = [
        item.kind === 'dish' ? t('fridge.dish') : null,
        item.source === 'received' ? t('fridge.received', { giver: item.giver || '' }).trim() : null,
        item.source === 'bought' ? t('fridge.bought') : null,
        item.expiry ? t(`expirySource.${item.expirySource}`) : null,
        item.confidence != null && item.confidence < 0.6 ? t('fridge.unsure') : null
      ].filter(Boolean);
      const row = h('div', { class: `review-item${item.confidence != null && item.confidence < 0.6 ? ' low' : ''}` },
        h('div', { class: 'review-top' }, check, name),
        h('div', { class: 'review-grid' },
          h('label', {}, h('span', {}, t('fridge.quantity')), qty),
          h('label', {}, h('span', {}, t('fridge.storage')), storage),
          h('label', { class: 'span2' }, h('span', {}, t('fridge.expiry')), expiry)
        ),
        tags.length ? h('div', { class: 'tags' }, tags.map((x) => h('span', { class: 'tag' }, x))) : null
      );
      rows.push({ item, check, name, qty, storage, expiry });
      list.append(row);
    };
    items.forEach(addRow);

    fill(root, 
      h('p', { class: 'intro' }, items.length ? t('fridge.reviewIntro', { count: items.length }) : t('fridge.reviewNone')),
      list,
      h('button', {
        class: 'btn ghost wide',
        onclick: () => addRow({ name: '', quantity: '', kind: 'ingredient', storage: 'fridge', expiry: '', expirySource: 'said', source: null, giver: '', addedDate: today(), confidence: null, fromAI: false })
      }, t('fridge.addMissing')),
      h('button', { class: 'btn primary wide', onclick: () => saveAll(rows, found, meta) }, t('fridge.save')),
      h('button', { class: 'btn ghost wide', onclick: drawMain }, t('fridge.cancel'))
    );
  };

  // 재고에 합치기: 같은 이름 + 같은 보관 위치면 새 정보로 갱신.
  const saveAll = async (rows, found, meta) => {
    const inventory = await getAll('inventory');
    const saved = [];
    for (const r of rows) {
      const name = r.name.value.trim();
      if (!r.check.checked || !name) continue;
      const expiry = r.expiry.value;
      const edited = name !== r.item.name || expiry !== r.item.expiry;
      const entry = {
        name, quantity: r.qty.value.trim(), grams: r.item.grams, kind: r.item.kind,
        storage: r.storage.value, expiry,
        expirySource: expiry !== r.item.expiry ? 'manual' : r.item.expirySource,
        source: r.item.source, giver: r.item.giver, addedDate: r.item.addedDate, status: 'have'
      };
      const same = inventory.find((x) => x.name === name && x.storage === entry.storage);
      await put('inventory', { ...(same || {}), ...entry, id: same ? same.id : newId(), updatedAt: Date.now() });
      saved.push({ name, fromAI: r.item.fromAI, edited });
    }
    // 인식 정확도 기록: AI가 찾은 것 중 고치지 않고 저장한 비율 (빠진 것을 직접 더하면 분모에 들어감)
    const kept = saved.filter((x) => x.fromAI && !x.edited).length;
    const manual = saved.filter((x) => !x.fromAI).length;
    const denom = found.length + manual;
    await put('scans', {
      id: newId(), date: new Date().toISOString(), engine: 'gemini', model: meta.model, input: meta.input,
      promptVersion: prompt.VERSION, appVersion: APP_VERSION, found, saved: saved.map((x) => x.name),
      accuracy: denom ? Math.round((kept / denom) * 100) : null
    });
    toast(t('fridge.saved', { count: saved.length }));
    location.hash = '#inventory';
  };

  drawMain();
  return root;
}
