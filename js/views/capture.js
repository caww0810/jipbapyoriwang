// 공통 입력 상자: 영상 · 사진 · 글. 내 주방 등록에 먼저 쓰고, 냉장고(재료 넣기)에서도 같은 것을 쓴다 (D17).
import { h } from '../ui.js';
import { t } from '../i18n/index.js';

// onSubmit({ files, text }) 를 부른다.
export function captureBox({ title, hint, onSubmit }) {
  const videoInput = h('input', { type: 'file', accept: 'video/*', hidden: true });
  const photoInput = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  const textArea = h('textarea', { class: 'input', rows: 4, placeholder: t('capture.textPlaceholder') });
  const textBox = h('div', { class: 'text-box', hidden: true },
    textArea,
    h('button', {
      class: 'btn primary wide',
      onclick: () => { const v = textArea.value.trim(); if (v) onSubmit({ files: [], text: v }); }
    }, t('capture.send'))
  );

  videoInput.addEventListener('change', () => {
    if (videoInput.files.length) onSubmit({ files: [...videoInput.files], text: '' });
    videoInput.value = '';
  });
  photoInput.addEventListener('change', () => {
    if (photoInput.files.length) onSubmit({ files: [...photoInput.files], text: '' });
    photoInput.value = '';
  });

  const bigButton = (icon, label, sub, onclick, primary) =>
    h('button', { class: `big-btn${primary ? ' primary' : ''}`, onclick },
      h('span', { class: 'big-btn-icon', 'aria-hidden': 'true' }, icon),
      h('span', { class: 'big-btn-text' }, h('strong', {}, label), h('small', {}, sub)));

  return h('section', { class: 'card capture' },
    h('h2', {}, title),
    h('p', { class: 'hint' }, hint),
    bigButton('🎥', t('capture.video'), t('capture.videoSub'), () => videoInput.click(), true),
    h('div', { class: 'big-row' },
      bigButton('📷', t('capture.photo'), t('capture.photoSub'), () => photoInput.click()),
      bigButton('✍️', t('capture.text'), t('capture.textSub'), () => { textBox.hidden = !textBox.hidden; if (!textBox.hidden) textArea.focus(); })
    ),
    textBox, videoInput, photoInput
  );
}
