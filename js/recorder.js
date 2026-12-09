// 목소리 녹음. 녹음한 소리를 16kHz 한 채널 WAV로 바꿔 AI에 보낸다 (아이폰 녹음 형식을 AI가 못 읽는 경우를 피하려고).
export async function startRecording() {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    throw Object.assign(new Error('녹음을 지원하지 않는 브라우저'), { kind: 'nomic' });
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    throw Object.assign(new Error(e.message), { kind: 'micdenied' });
  }
  const rec = new MediaRecorder(stream);
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.start(1000);
  const stopTracks = () => stream.getTracks().forEach((t) => t.stop());
  return {
    stop: () => new Promise((resolve) => {
      rec.onstop = async () => {
        stopTracks();
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/mp4' });
        resolve(await toWav(blob));
      };
      rec.stop();
    }),
    cancel: () => { try { rec.stop(); } catch (_) { /* 이미 멈춤 */ } stopTracks(); }
  };
}

async function toWav(blob) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
    ctx.close?.();
    const rate = 16000;
    const off = new OfflineAudioContext(1, Math.ceil(audio.duration * rate), rate);
    const src = off.createBufferSource();
    src.buffer = audio; src.connect(off.destination); src.start();
    const data = (await off.startRendering()).getChannelData(0);
    const buf = new DataView(new ArrayBuffer(44 + data.length * 2));
    const w = (o, s) => [...s].forEach((c, i) => buf.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); buf.setUint32(4, 36 + data.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    buf.setUint32(16, 16, true); buf.setUint16(20, 1, true); buf.setUint16(22, 1, true);
    buf.setUint32(24, rate, true); buf.setUint32(28, rate * 2, true); buf.setUint16(32, 2, true); buf.setUint16(34, 16, true);
    w(36, 'data'); buf.setUint32(40, data.length * 2, true);
    for (let i = 0; i < data.length; i++) buf.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 0x7fff, true);
    return new File([buf], 'voice.wav', { type: 'audio/wav' });
  } catch (_) {
    // 바꾸기에 실패하면 원래 녹음을 그대로 보낸다
    return new File([blob], 'voice', { type: blob.type || 'audio/mp4' });
  }
}
