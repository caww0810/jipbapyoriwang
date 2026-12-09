// 공통 입력 상자: 영상 · 사진 · 말 · 글. 내 주방 등록과 냉장고(재료 넣기)에서 같은 것을 쓴다 (D17, D22).
import { h, fill } from '../ui.js';
import { t } from '../i18n/index.js';
import { startRecording } from '../recorder.js';

const MAX_SECONDS = 180;

// onSubmit({ files, text }) 를 부른다.
export function captureBox({ title, hint, onSubmit }) {
  const videoInput = h('input', { type: 'file', accept: 'video/*', hidden: true });
  // 사진: 카메라로 바로 한 장씩 찍기 + 앨범에서 여러 장 고르기. 모아 두었다가 고른 것만 한 번에 보낸다 (D32).
  const cameraInput = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true });
  const albumInput = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  let photos = []; // { file, url }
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
  const addPhotos = (input) => {
    for (const file of input.files) photos.push({ file, url: URL.createObjectURL(file) });
    input.value = '';
    drawTray();
  };
  cameraInput.addEventListener('change', () => addPhotos(cameraInput));
  albumInput.addEventListener('change', () => addPhotos(albumInput));
  const clearPhotos = () => { photos.forEach((p) => URL.revokeObjectURL(p.url)); photos = []; };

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
      bigButton('📷', t('capture.photo'), null, () => { drawTray(); cameraInput.click(); }),
      bigButton('🎤', t('capture.voice'), null, record),
      bigButton('✍️', t('capture.text'), null, () => { textBox.hidden = !textBox.hidden; if (!textBox.hidden) textArea.focus(); })
    ),
    error ? h('p', { class: 'status error' }, error) : null,
    textBox, videoInput, cameraInput, albumInput
  );

  // 사진 모음 화면: 찍은 사진을 작게 모아 보여 주고, 빼고 싶은 건 ×로 뺀 뒤 한 번에 보낸다.
  const drawTray = () => {
    const n = photos.length;
    fill(box,
      h('h2', {}, t('capture.trayTitle', { n })),
      h('p', { class: 'hint' }, n ? t('capture.trayHint') : t('capture.trayEmpty')),
      n ? h('div', { class: 'photo-tray' }, ...photos.map((p, i) => h('div', { class: 'thumb' },
        h('img', { src: p.url, alt: t('capture.photoN', { n: i + 1 }) }),
        h('button', {
          class: 'thumb-x', 'aria-label': t('capture.removePhoto', { n: i + 1 }),
          onclick: () => { URL.revokeObjectURL(p.url); photos.splice(i, 1); drawTray(); }
        }, '×')))) : null,
      h('div', { class: 'big-row compact' },
        bigButton('📷', t('capture.moreCamera'), null, () => cameraInput.click()),
        bigButton('🖼️', t('capture.fromAlbum'), null, () => albumInput.click())
      ),
      n ? h('button', {
        class: 'btn primary wide',
        onclick: () => { const files = photos.map((p) => p.file); clearPhotos(); onSubmit({ files, text: '' }); }
      }, t('capture.sendPhotos', { n })) : null,
      h('button', { class: 'btn ghost wide', onclick: () => { clearPhotos(); drawButtons(); } }, t('capture.cancel')),
      cameraInput, albumInput
    );
  };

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
