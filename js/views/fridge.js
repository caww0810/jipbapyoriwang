// 넣기 탭: 영상·사진(냉장고, 주방, 영수증)·말·글로 넣기 → AI가 재료와 도구·양념으로 나눔 → 확인·수정 → 재료는 재고, 도구·양념은 내 주방에 저장 (D26).
import { h, fill, section, toast } from '../ui.js';
import { t } from '../i18n/index.js';
import { quotaText, usageLine } from './quota.js';
import { captureBox } from './capture.js';
import { workingPanel } from './working.js';
import { analyze, cleanList } from '../ai/index.js';
import { getAll, put, newId, getSetting, setSetting } from '../store.js';
import { DEFAULT_KITCHEN } from '../defaults.js';
import { APP_VERSION } from '../version.js';
import { today } from '../date.js';
import * as prompt from '../prompts/scan.js';
import { sameKey } from '../names.js';
import { clearStale } from '../places.js';

const STORAGES = ['fridge', 'freezer', 'room'];
// 내 주방에는 닳지 않는 것만 (D40). 양념·소스·오일은 재료처럼 재고로.
const KITCHEN_GROUPS = ['tools', 'measures', 'avoid'];
const KINDS = ['ingredient', 'dish', 'seasoning'];
const isNull = (v) => v == null || /^(null|none|undefined|)$/i.test(String(v).trim());

export async function render() {
  const root = h('div', {});

  // 사진이 많으면 3장씩 나눠 동시에 보내고 결과를 합친다 (D38). 한 번에 9장보다 3장씩 3번이 훨씬 빨리 끝난다.
  const BATCH = 3;
  let knownTools = []; // 이미 내 주방에 있는 도구 이름 (AI에게 알려 줘서 겹치지 않게, D44)
  const analyzeBatches = async (files, text, panel, stats) => {
    const groups = [];
    for (let i = 0; i < files.length; i += BATCH) groups.push(files.slice(i, i + BATCH));
    let done = 0;
    const show = () => panel.update('batch', { done, total: groups.length, photos: files.length });
    show();
    const t0 = Date.now();
    const results = await Promise.allSettled(groups.map(async (g, i) => {
      const st = {};
      const r = await analyze({
        system: prompt.system(today(), knownTools), instruction: prompt.INSTRUCTION, files: g, text: i === 0 ? text : '',
        // 묶음마다 '붐벼서 바꾸는 중' 같은 소식은 그대로 보여 주고, 나머지는 묶음 진행률로
        onStatus: (kind, info) => (kind === 'switch' || kind === 'lastTry' ? panel.update(kind, info) : show()),
        signal: panel.signal, stats: st
      });
      done++; show();
      return { r, st };
    }));
    const ok = results.filter((x) => x.status === 'fulfilled').map((x) => x.value);
    if (!ok.length) throw results[0].reason;
    const merged = { items: [] };
    const seen = new Set();
    for (const { r } of ok) {
      for (const it of Array.isArray(r.items) ? r.items : []) {
        const k = sameKey(it?.name) + '|' + (it?.storage || '');
        if (!it || seen.has(k)) continue; // 두 사진에 같은 것이 찍혀도 한 번만
        seen.add(k); merged.items.push(it);
      }
      for (const key of [...KITCHEN_GROUPS, 'pantry']) merged[key] = [...(merged[key] || []), ...(Array.isArray(r[key]) ? r[key] : [])];
    }
    const sts = ok.map((x) => x.st);
    Object.assign(stats, {
      model: [...new Set(sts.map((x) => x.model))].join(', '),
      mb: Math.round(files.reduce((a, f) => a + f.size, 0) / 104857.6) / 10,
      uploadMs: Math.max(...sts.map((x) => x.uploadMs || 0)),
      aiMs: Math.max(...sts.map((x) => x.aiMs || 0)),
      totalMs: Date.now() - t0,
      tries: sts.flatMap((x) => x.tries || []),
      batches: groups.length,
      failedPhotos: results.reduce((a, x, i) => a + (x.status === 'rejected' ? groups[i].length : 0), 0)
    });
    return merged;
  };

  // 보내던 것 이어 하기 (D33): 아이폰은 앱을 나가면 보내던 요청을 끊거나 앱을 다시 시작한다.
  // 그래서 보내기 전에 사진·영상·글을 기기에 잠시 보관해 두고, 결과를 저장하거나 지우면 없앤다.
  // 아이폰은 카메라로 찍은 파일을 '임시 파일 주소'로만 넘겨줘서, 나중에 그 주소의 파일이 지워질 수 있다.
  // 그래서 주소가 아니라 내용(바이트)을 복사해서 보관한다 (D36).
  const savePending = async (files, text) => {
    try {
      const copies = await Promise.all(files.map(async (f) => ({
        // 아주 큰 영상(150MB 넘음)은 메모리가 모자랄 수 있어 복사하지 않음
        blob: f.size > 150 * 1048576 ? f : new Blob([await f.arrayBuffer()], { type: f.type }), name: f.name || 'file', type: f.type
      })));
      await setSetting('pending', { at: Date.now(), text, files: copies });
      return copies.map((c) => new File([c.blob], c.name, { type: c.type }));
    } catch (_) {
      return files;
    }
  };
  const clearPending = () => setSetting('pending', null).catch(() => {});
  const loadPending = async () => {
    try { const p = await getSetting('pending', null); return p && p.at ? p : null; } catch (_) { return null; }
  };
  const pendingFiles = (p) => (p.files || []).map((f) => new File([f.blob], f.name, { type: f.type }));

  const resumeCard = (p) => {
    const n = (p.files || []).length;
    const what = p.files?.some((f) => f.type.startsWith('video/')) ? t('fridge.pendingVideo')
      : p.files?.some((f) => f.type.startsWith('audio/')) ? t('fridge.pendingVoice')
      : n ? t('fridge.pendingPhotos', { n }) : t('fridge.pendingText');
    const time = new Date(p.at).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
    return h('section', { class: 'card resume' },
      h('h2', {}, p.result ? t('fridge.pendingResultTitle') : t('fridge.pendingTitle')),
      h('p', { class: 'hint' }, t(p.result ? 'fridge.pendingResultHint' : 'fridge.pendingHint', { what, time })),
      p.result
        ? h('button', { class: 'btn primary wide', onclick: () => drawReview(p.result.items, p.result.gear, p.result.meta) }, t('fridge.pendingShow'))
        : h('button', { class: 'btn primary wide', onclick: () => run({ files: pendingFiles(p), text: p.text || '' }) }, t('fridge.pendingResend')),
      h('button', { class: 'btn ghost wide', onclick: async () => { await clearPending(); drawMain(); } }, t('fridge.pendingDiscard'))
    );
  };

  const drawMain = async () => {
    const p = await loadPending();
    fill(root,
      p ? resumeCard(p) : null,
      captureBox({ title: t('fridge.captureTitle'), hint: t('fridge.captureHint'), onSubmit: run }),
      h('details', { class: 'tips' }, h('summary', {}, t('fridge.tipsTitle')), h('p', { class: 'hint' }, t('fridge.tips')))
    );
  };

  const run = async ({ files: picked, text }) => {
    let files = picked;
    const isVideo = files.some((f) => f.type.startsWith('video/'));
    const isVoice = files.some((f) => f.type.startsWith('audio/'));
    const input = isVideo ? 'video' : isVoice ? 'voice' : files.length ? 'photo' : 'text';
    const panel = workingPanel({ firstText: t(isVideo ? 'fridge.workingVideo' : isVoice ? 'fridge.workingVoice' : 'fridge.working'), onCancel: async () => { await clearPending(); drawMain(); }, input });
    fill(root, panel.el);
    files = await savePending(files, text);
    const stats = {};
    try {
      const k0 = await getSetting('kitchen', DEFAULT_KITCHEN);
      knownTools = [...(k0.tools || []), ...(k0.measures || [])];
      const result = input === 'photo' && files.length > BATCH
        ? await analyzeBatches(files, text, panel, stats)
        : await analyze({
          system: prompt.system(today(), knownTools), instruction: prompt.INSTRUCTION, files, text,
          onStatus: panel.update, signal: panel.signal, stats
        });
      // 예전 지시문처럼 양념을 pantry로 따로 주면 재고(양념)로 바꿔 넣는다 (D40)
      const pantryItems = cleanList(result.pantry).map((name) => ({ name, kind: 'seasoning', storage: 'room', expirySource: 'estimated' }));
      const items = [...(Array.isArray(result.items) ? result.items : []), ...pantryItems]
        .filter((x) => x && !isNull(x.name))
        .map((x) => ({
          name: String(x.name).trim(),
          quantity: isNull(x.quantity) ? '' : String(x.quantity),
          grams: typeof x.grams === 'number' ? x.grams : null,
          kind: KINDS.includes(x.kind) ? x.kind : 'ingredient',
          storage: STORAGES.includes(x.storage) ? x.storage : x.kind === 'seasoning' ? 'room' : 'fridge',
          expiry: isNull(x.expiry) ? '' : String(x.expiry).slice(0, 10),
          expirySource: ['said', 'label', 'estimated'].includes(x.expirySource) ? x.expirySource : 'estimated',
          source: x.source === 'received' ? 'received' : x.source === 'bought' ? 'bought' : null,
          giver: isNull(x.giver) ? '' : String(x.giver),
          addedDate: isNull(x.addedDate) ? today() : String(x.addedDate).slice(0, 10),
          confidence: typeof x.confidence === 'number' ? x.confidence : null,
          fromAI: true
        }));
      const kitchen = await getSetting('kitchen', DEFAULT_KITCHEN);
      const gear = KITCHEN_GROUPS.flatMap((key) => cleanList(result[key])
        .filter((name) => !kitchen[key].includes(name))
        .map((name) => ({ key, name })));
      if (panel.signal.aborted) return;
      const meta = { input, model: stats.model, stats, photos: isVideo || isVoice ? 0 : files.length };
      // 결과도 보관: 확인 화면에서 앱을 나갔다 와도 다시 볼 수 있게. 결과가 있으면 사진은 더 필요 없음.
      await setSetting('pending', { at: Date.now(), result: { items, gear, meta } }).catch(() => {});
      drawReview(items, gear, meta);
    } catch (e) {
      if (e.name === 'NotFoundError' || e.name === 'NotReadableError') {
        // 보관해 둔 사진·영상을 아이폰이 지워서 읽을 수 없음 → 보관본을 비우고 다시 찍도록 안내
        await clearPending();
        drawError({ kind: 'lost', message: `${e.name}: ${e.message}` });
      } else if (e.kind !== 'cancelled') drawError(e);
    } finally {
      panel.stop();
    }
  };

  const drawError = (e) => {
    const map = { nokey: 'ai.noKey', badkey: 'ai.badKey', offline: 'ai.offline', toobig: 'ai.tooBig', busy: 'ai.busy', quota: 'ai.quota', timeout: 'ai.timeout', nomodel: 'ai.noModel', lost: 'ai.lost' };
    // 영어 원문 오류는 바로 보여 주지 않고, 쉬운 말 + 접어 둔 '자세히'에만 (D35)
    fill(root, h('div', { class: 'working' },
      h('p', { class: 'status error' }, e.kind === 'quota' ? quotaText(e) : t(map[e.kind] || 'ai.fail')),
      e.kind === 'quota' ? usageLine() : null,
      e.kind === 'lost' ? null : h('p', { class: 'hint' }, t('ai.keptNote')),
      !map[e.kind] || e.kind === 'nomodel' ? h('details', { class: 'err-detail' }, h('summary', {}, t('ai.detail')), h('p', {}, e.message)) : null,
      e.kind === 'nokey' || e.kind === 'badkey' || e.kind === 'nomodel' ? h('a', { class: 'btn primary wide link-btn', href: '#settings' }, t('ai.goSettings'))
        : e.kind === 'lost' ? null
        : h('button', { class: 'btn primary wide', onclick: async () => { const p = await loadPending(); if (p && !p.result) run({ files: pendingFiles(p), text: p.text || '' }); else drawMain(); } }, t('fridge.pendingResend')),
      h('button', { class: 'btn ghost wide', onclick: drawMain }, t('fridge.back'))
    ));
  };

  // 내 주방에 비슷한 도구가 이미 있는지 (D44): 같은 브랜드(첫 낱말)이거나 이름이 서로를 품으면 '비슷함'.
  // 예) 새 "스타우브 주물냄비 (레드)" ↔ 기존 "스타우브 꼬꼬떼 20cm" → 비슷함 → 기본으로 체크를 풀어 둔다.
  const similarTool = (g, kitchen) => {
    if (g.key === 'avoid') return null;
    const key = sameKey(g.name);
    const brand = String(g.name).trim().split(/\s+/)[0];
    const list = [...(kitchen.tools || []), ...(kitchen.measures || [])];
    // 크기가 둘 다 적혀 있고 서로 다르면 다른 도구 (냄비·프라이팬은 크기별로 여러 개, D61)
    const size = (n) => (/(\d+(?:\.\d+)?)\s*(cm|센티|L|리터)/i.exec(String(n)) || [])[1] || null;
    const mySize = size(g.name);
    return list.find((x) => {
      if (mySize && size(x) && size(x) !== mySize) return false;
      const k = sameKey(x);
      if (k.includes(key) || key.includes(k)) return true;
      const b = String(x).trim().split(/\s+/)[0];
      return brand.length >= 2 && b === brand && String(g.name).trim().includes(' ');
    }) || null;
  };

  // 걸린 시간 한 줄 (D38): 어디서 느렸는지 보이게. 예) 85초 걸림 · 올리기 2초 · AI 83초 · 붐벼서 버전 바꿈 1번
  const timingLine = (st) => {
    if (!st?.totalMs) return null;
    const sec = (ms) => Math.round((ms || 0) / 1000);
    const switched = (st.tries || []).filter((x) => x.kind).length;
    const parts = [t('fridge.took', { sec: sec(st.totalMs) })];
    if (st.uploadMs > 1500) parts.push(t('fridge.tookUpload', { sec: sec(st.uploadMs) }));
    parts.push(t('fridge.tookAI', { sec: sec(st.aiMs) }));
    if (st.batches) parts.push(t('fridge.tookBatches', { n: st.batches }));
    parts.push(t('fridge.tookSwitched', { n: switched })); // 0번이어도 보여 준다 (D42)
    if (st.model) parts.push(st.model);
    return h('p', { class: 'hint pad timing' }, parts.join(' · '));
  };

  // 확인·수정 화면
  const drawReview = async (items, gear, meta) => {
    const found = items.map((x) => x.name);
    // 이미 재고에 있는 재료 (실패·다시 보내기로 같은 걸 또 올렸을 때 겹치지 않게, D37)
    const inventory = await getAll('inventory').catch(() => []);
    const findStock = (name) => inventory.find((x) => sameKey(x.name) === sameKey(name));
    let dupCount = 0;
    const rows = [];
    const list = h('div', { class: 'review-list' });

    const saveBtn = h('button', { class: 'btn primary wide sticky-save', onclick: () => saveAll(rows, found, meta, gearRef) });
    let gearRef = [];
    const updateCount = () => { saveBtn.textContent = t('fridge.saveCount', { count: rows.filter((r) => r.check.checked).length + gearRef.filter((g) => g.box.checked).length }); };

    // 한 줄 요약: [체크] 이름 / 양 · 보관 · 소비기한(출처)  [고치기]. 누르면 아래에 고치는 칸이 펼쳐진다.
    const addRow = (item, open = false) => {
      const low = item.confidence != null && item.confidence < 0.6;
      const stock = item.fromAI ? findStock(item.name) : null;
      if (stock) dupCount++;
      const check = h('input', { type: 'checkbox', checked: !stock, 'aria-label': t('fridge.include'), onchange: () => { row.classList.toggle('off', !check.checked); updateCount(); } });
      const name = h('input', { class: 'input', value: item.name, placeholder: t('fridge.name') });
      const qty = h('input', { class: 'input', value: item.quantity, placeholder: t('fridge.quantity') });
      const storage = h('select', { class: 'input' }, STORAGES.map((s) => h('option', { value: s, selected: s === item.storage }, t(`storage.${s}`))));
      const expiry = h('input', { class: 'input date', type: 'date', value: item.expiry });
      const title = h('strong', {});
      const dupNote = h('small', { class: 'dup-note' });
      const sub = h('small', {});
      const refresh = () => {
        title.textContent = name.value || t('fridge.name');
        const e = expiry.value ? `${expiry.value.slice(5).replace('-', '/')}${expiry.value === item.expiry ? ` ${t(`expirySource.${item.expirySource}`)}` : ''}` : t('inventory.noDate');
        sub.textContent = [
          qty.value, t(`storage.${storage.value}`), e,
          item.kind === 'dish' ? t('fridge.dish') : item.kind === 'seasoning' ? t('fridge.seasoning') : null,
          item.source === 'received' ? t('fridge.received', { giver: item.giver || '' }).trim() : null,
          low ? t('fridge.unsure') : null
        ].filter(Boolean).join(' · ');
        dupNote.textContent = stock ? t(check.checked ? 'fridge.dupReplace' : 'fridge.dupSkip', { qty: stock.quantity || t(`storage.${stock.storage}`) }) : '';
      };
      [name, qty, storage, expiry].forEach((el) => el.addEventListener('input', refresh));
      storage.addEventListener('change', refresh);
      const editor = h('div', { class: 'row-editor', hidden: !open },
        h('label', { class: 'span2' }, h('span', {}, t('fridge.name')), name),
        h('label', {}, h('span', {}, t('fridge.quantity')), qty),
        h('label', {}, h('span', {}, t('fridge.storage')), storage),
        h('label', { class: 'span2' }, h('span', {}, t('fridge.expiry')), expiry)
      );
      const toggle = () => { editor.hidden = !editor.hidden; editBtn.textContent = editor.hidden ? t('fridge.edit') : t('fridge.done'); };
      const editBtn = h('button', { class: 'btn small ghost', onclick: toggle }, open ? t('fridge.done') : t('fridge.edit'));
      check.addEventListener('change', refresh);
      const row = h('div', { class: `review-row${low ? ' low' : ''}${stock ? ' dup off' : ''}` },
        h('div', { class: 'review-line' },
          check,
          h('div', { class: 'review-text', onclick: toggle }, title, sub, stock ? dupNote : null),
          editBtn),
        editor);
      refresh();
      rows.push({ item, check, name, qty, storage, expiry, stock });
      list.append(row);
      updateCount();
    };
    items.forEach((x) => addRow(x));

    // 도구·식기 줄도 저장 전에 고칠 수 있게: 이름(브랜드·모델·크기·색)과 어디에 넣을지 (D43)
    const gearRow = (g) => {
      const like = similarTool(g, kitchenNow);
      const box = h('input', { type: 'checkbox', checked: !like, 'aria-label': t('fridge.include'), onchange: () => { row.classList.toggle('off', !box.checked); updateCount(); } });
      const name = h('input', { class: 'input', value: g.name, placeholder: t('fridge.gearNamePh') });
      const group = h('select', { class: 'input' }, KITCHEN_GROUPS.map((k) => h('option', { value: k, selected: k === g.key }, t(`kitchen.${k}`))));
      const title = h('strong', {});
      const sub = h('small', {});
      const refresh = () => {
        title.textContent = name.value || t('fridge.name');
        sub.textContent = like ? `${t(`kitchen.${group.value}`)} · ${t('fridge.gearLike', { name: like })}` : t(`kitchen.${group.value}`);
      };
      name.addEventListener('input', refresh); group.addEventListener('change', refresh);
      const editor = h('div', { class: 'row-editor', hidden: true },
        h('label', { class: 'span2' }, h('span', {}, t('fridge.gearName')), name),
        h('label', { class: 'span2' }, h('span', {}, t('fridge.gearGroup')), group),
        h('p', { class: 'hint span2' }, t('fridge.gearNameHint'))
      );
      const toggle = () => { editor.hidden = !editor.hidden; editBtn.textContent = editor.hidden ? t('fridge.edit') : t('fridge.done'); };
      const editBtn = h('button', { class: 'btn small ghost', onclick: toggle }, t('fridge.edit'));
      const row = h('div', { class: `review-row${like ? ' dup off' : ''}` },
        h('div', { class: 'review-line' }, box, h('div', { class: 'review-text', onclick: toggle }, title, sub), editBtn),
        editor);
      refresh();
      return { g, box, name, group, row };
    };
    const kitchenNow = await getSetting('kitchen', DEFAULT_KITCHEN);
    const gearChecks = gear.map(gearRow);
    gearRef = gearChecks;
    updateCount();
    const gearSection = gearChecks.length ? h('div', {},
      h('h2', { class: 'list-title' }, t('fridge.gearTitle', { count: gearChecks.length })),
      h('p', { class: 'hint pad' }, t('fridge.gearHint')),
      h('div', { class: 'review-list' }, gearChecks.map((x) => x.row))
    ) : null;

    fill(root, 
      h('p', { class: 'intro' }, items.length || gear.length ? t('fridge.reviewIntro2', { foods: items.length, gear: gear.length }) : t('fridge.reviewNone')),
      dupCount ? h('p', { class: 'intro dup-intro' }, t('fridge.dupIntro', { n: dupCount })) : null,
      meta?.stats?.failedPhotos ? h('p', { class: 'intro dup-intro' }, t('fridge.someFailed', { n: meta.stats.failedPhotos })) : null,
      timingLine(meta?.stats),
      items.length ? h('h2', { class: 'list-title' }, t('fridge.foodsTitle', { count: items.length })) : null,
      items.length ? list : null,
      h('button', {
        class: 'btn ghost wide',
        onclick: () => addRow({ name: '', quantity: '', kind: 'ingredient', storage: 'fridge', expiry: '', expirySource: 'manual', source: null, giver: '', addedDate: today(), confidence: null, fromAI: false }, true)
      }, t('fridge.addMissing')),
      gearSection,
      h('button', { class: 'btn ghost wide', onclick: async () => { await clearPending(); drawMain(); } }, t('fridge.cancel')),
      saveBtn
    );
  };

  // 재고에 합치기: 같은 이름 + 같은 보관 위치면 새 정보로 갱신.
  const saveAll = async (rows, found, meta, gearChecks = []) => {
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
      // 같은 재료(이름 기준, D37)가 재고에 있으면 새로 만들지 않고 그 줄을 이번 정보로 바꾼다
      const same = inventory.find((x) => sameKey(x.name) === sameKey(name));
      const record = { ...(same || {}), ...entry, id: same ? same.id : newId(), updatedAt: Date.now() };
      await put('inventory', record);
      if (!same) inventory.push(record); // 이번 목록 안에서 같은 것이 두 번 나와도 하나로
      saved.push({ name, fromAI: r.item.fromAI, edited });
    }
    // 인식 정확도 기록: AI가 찾은 것 중 고치지 않고 저장한 비율 (빠진 것을 직접 더하면 분모에 들어감)
    const kept = saved.filter((x) => x.fromAI && !x.edited).length;
    const manual = saved.filter((x) => !x.fromAI).length;
    const skippedDup = rows.filter((r) => r.stock && !r.check.checked).length; // 이미 있어서 뺀 것은 AI 잘못이 아님
    const denom = found.length - skippedDup + manual;
    await put('scans', {
      id: newId(), date: new Date().toISOString(), engine: 'gemini', model: meta.model, input: meta.input,
      promptVersion: prompt.VERSION, appVersion: APP_VERSION, found, saved: saved.map((x) => x.name),
      accuracy: denom ? Math.round((kept / denom) * 100) : null,
      // 걸린 시간 기록 (D31): 파일 크기, 올리기·AI 답 시간, 시도한 버전과 실패 이유
      mb: meta.stats?.mb, photos: meta.photos, uploadMs: meta.stats?.uploadMs, aiMs: meta.stats?.aiMs,
      totalMs: meta.stats?.totalMs, tries: meta.stats?.tries
    });
    // 도구·양념은 내 주방에
    const kitchen = await getSetting('kitchen', DEFAULT_KITCHEN);
    let gearCount = 0;
    for (const g of gearChecks) {
      const name = g.name.value.trim();
      const key = g.group.value;
      if (g.box.checked && name && !kitchen[key].includes(name)) { kitchen[key].push(name); gearCount++; }
    }
    if (gearCount) await setSetting('kitchen', kitchen);
    await clearPending();
    clearStale(); // 새로 찍었으니 '오랜만' 안내는 그만 (D58)
    toast(t('fridge.saved2', { foods: saved.length, gear: gearCount }));
    location.hash = saved.length ? '#inventory' : '#kitchen';
  };

  drawMain();
  return root;
}
