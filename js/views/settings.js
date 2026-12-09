// 설정: 언어, AI 엔진, Gemini API 키(기기에만 저장), 연결 테스트, 모델 선택.
import { h, section, toast } from '../ui.js';
import { t, LANGUAGES, languageName, setLanguage } from '../i18n/index.js';
import { getSetting, setSetting } from '../store.js';
import { DEFAULT_SETTINGS } from '../defaults.js';
import { APP_VERSION } from '../version.js';
import { listModels, pickDefaultModel } from '../ai/gemini.js';

export async function render({ rerender }) {
  const s = await getSetting('app', DEFAULT_SETTINGS);
  let models = s.geminiModel ? [{ id: s.geminiModel, label: s.geminiModel }] : [];
  const save = () => setSetting('app', s);

  const keyInput = h('input', {
    class: 'input mono', type: 'password', value: s.geminiKey, placeholder: t('settings.keyPlaceholder'),
    autocomplete: 'off', autocapitalize: 'off', spellcheck: false
  });
  const showBtn = h('button', {
    class: 'btn ghost',
    onclick: () => {
      const hidden = keyInput.type === 'password';
      keyInput.type = hidden ? 'text' : 'password';
      showBtn.textContent = hidden ? t('settings.hide') : t('settings.show');
    }
  }, t('settings.show'));

  const status = h('p', { class: 'status', role: 'status' });
  const modelSelect = h('select', {
    class: 'input',
    onchange: (e) => { s.geminiModel = e.target.value; save(); }
  });
  const fillModels = () => {
    modelSelect.replaceChildren(
      ...(models.length ? [] : [h('option', { value: '' }, t('settings.modelNone'))]),
      ...models.map((m) => h('option', { value: m.id, selected: m.id === s.geminiModel }, m.id))
    );
  };
  fillModels();

  const test = async () => {
    status.className = 'status';
    status.textContent = t('settings.testing');
    try {
      models = await listModels(s.geminiKey);
      if (!models.some((m) => m.id === s.geminiModel)) {
        s.geminiModel = pickDefaultModel(models);
        await save();
      }
      fillModels();
      status.className = 'status ok';
      status.textContent = t('settings.testOk', { count: models.length });
    } catch (e) {
      const map = { nokey: 'settings.testNoKey', badkey: 'settings.testBadKey', offline: 'settings.testOffline' };
      status.className = 'status error';
      status.textContent = map[e.kind] ? t(map[e.kind]) : t('settings.testFail', { message: e.message });
    }
  };

  return h('div', {},
    section(t('settings.language'),
      h('select', {
        class: 'input',
        onchange: async (e) => { s.language = e.target.value; await save(); await setLanguage(s.language); rerender(); }
      }, LANGUAGES.map((code) => h('option', { value: code, selected: code === s.language }, languageName(code)))),
      h('p', { class: 'hint' }, t('settings.languageHint'))
    ),
    section(t('settings.engine'),
      h('label', { class: 'radio' },
        h('input', { type: 'radio', name: 'engine', checked: true }), t('settings.engineGemini')),
      h('label', { class: 'radio disabled' },
        h('input', { type: 'radio', name: 'engine', disabled: true }), t('settings.engineClaude'))
    ),
    section(t('settings.geminiKey'),
      h('p', { class: 'hint' }, t('settings.geminiKeyHint')),
      h('div', { class: 'row' }, keyInput, showBtn),
      h('div', { class: 'row' },
        h('button', {
          class: 'btn primary',
          onclick: async () => { s.geminiKey = keyInput.value.trim(); await save(); toast(t('settings.keySaved')); }
        }, t('settings.save')),
        h('button', {
          class: 'btn ghost',
          onclick: async () => {
            s.geminiKey = ''; s.geminiModel = ''; keyInput.value = ''; models = [];
            await save(); fillModels(); status.textContent = ''; toast(t('settings.keyCleared'));
          }
        }, t('settings.clearKey'))
      ),
      h('button', { class: 'btn wide', onclick: test }, t('settings.test')),
      status
    ),
    section(t('settings.model'),
      modelSelect,
      h('p', { class: 'hint' }, t('settings.modelHint'))
    ),
    section(t('settings.privacy'),
      h('p', { class: 'hint' }, t('settings.privacyText')),
      h('p', { class: 'hint' }, t('settings.storageText'))
    ),
    section(t('settings.about'),
      h('p', { class: 'hint' }, `${t('app.name')} · ${t('app.version', { version: APP_VERSION })}`)
    )
  );
}
