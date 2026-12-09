// 공통 입력 상자: 영상 · 사진 · 말 · 글. 내 주방 등록과 냉장고(재료 넣기)에서 같은 것을 쓴다 (D17, D22).
import { h, fill } from '../ui.js';
import { t } from '../i18n/index.js';
import { startRecording } from '../recorder.js';

const MAX_SECONDS = 180;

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
      h('span', { class: 'big-btn-text' }, h('strong', {}, label), sub ? h('small', {}, sub) : null));

  const box = h('section', { class: 'card capture' });

  const drawButtons = (error) => fill(box,
    h('h2', {}, title),
    h('p', { class: 'hint' }, hint),
    bigButton('🎥', t('capture.video'), t('capture.videoSub'), () => videoInput.click(), true),
    h('div', { class: 'big-row three' },
      bigButton('📷', t('capture.photo'), null, () => photoInput.click()),
      bigButton('🎤', t('capture.voice'), null, record),
      bigButton('✍️', t('capture.text'), null, () => { textBox.hidden = !textBox.hidden; if (!textBox.hidden) textArea.focus(); })
    ),
    error ? h('p', { class: 'status error' }, error) : null,
    textBox, videoInput, photoInput
  );

  // 말로 하기: 누르면 녹음 시작, "다 말했어요"를 누르면 AI에게 보낸다.
  const record = async () => {
    let rec;
    try {
      rec = await startRecording();
    } catch (e) {
      drawButtons(t(e.kind === 'micdenied' ? 'capture.micDenied' : 'capture.noMic'));
      return;
    }
    let sec = 0;
    const clock = h('span', { class: 'rec-clock' }, '0:00');
    const timer = setInterval(() => {
      sec++;
      clock.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      if (sec >= MAX_SECONDS) finish();
    }, 1000);
    const finish = async () => {
      clearInterval(timer);
      const file = await rec.stop();
      drawButtons();
      onSubmit({ files: [file], text: textArea.value.trim() });
    };
    fill(box,
      h('h2', {}, t('capture.recording')),
      h('p', { class: 'hint' }, t('capture.recordingHint')),
      h('div', { class: 'rec-live' }, h('span', { class: 'rec-dot', 'aria-hidden': 'true' }), clock),
      h('button', { class: 'big-btn primary rec-stop', onclick: finish },
        h('span', { class: 'big-btn-icon', 'aria-hidden': 'true' }, '■'),
        h('span', { class: 'big-btn-text' }, h('strong', {}, t('capture.stop')), h('small', {}, t('capture.stopSub')))),
      h('button', { class: 'btn ghost wide', onclick: () => { clearInterval(timer); rec.cancel(); drawButtons(); } }, t('capture.cancel'))
    );
  };

  drawButtons();
  return box;
}
