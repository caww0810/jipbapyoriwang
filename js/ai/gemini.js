// Gemini API 연결부. 아이폰 브라우저가 Google 서버를 직접 부른다 (중간 서버 없음).
// 키는 요청 머리글(x-goog-api-key)에만 실어 보내고, 주소에는 넣지 않는다.
const BASE = 'https://generativelanguage.googleapis.com/v1beta';

export class GeminiError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind; // 'nokey' | 'badkey' | 'offline' | 'other'
  }
}

async function call(path, key, options = {}) {
  if (!key) throw new GeminiError('nokey', 'no key');
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
  } catch (e) {
    throw new GeminiError('offline', e.message);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = body?.error?.message || `HTTP ${res.status}`;
    const bad = res.status === 400 && /api key/i.test(msg) || res.status === 401 || res.status === 403;
    throw new GeminiError(bad ? 'badkey' : 'other', msg);
  }
  return body;
}

// 연결 테스트: 모델 목록만 받아 온다. 글 생성이 아니라서 하루 사용 한도를 거의 쓰지 않는다.
export async function listModels(key) {
  const models = [];
  let pageToken = '';
  do {
    const q = new URLSearchParams({ pageSize: '1000' });
    if (pageToken) q.set('pageToken', pageToken);
    const body = await call(`/models?${q}`, key);
    models.push(...(body.models || []));
    pageToken = body.nextPageToken || '';
  } while (pageToken);
  return models
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => ({ id: m.name.replace(/^models\//, ''), label: m.displayName || m.name }));
}

// 동영상·사진 인식에 쓸 모델을 자동으로 고른다.
// 원칙: 'flash' 계열(빠르고 무료 등급 있음) 중 미리보기·특수용(음성, 이미지 생성 등)이 아닌 것, 그중 번호가 가장 높은 것.
// 모델 이름은 Google이 자주 바꾸므로 코드에 고정하지 않는다.
export function pickDefaultModel(models) {
  const special = /(preview|exp|lite|image|tts|audio|live|thinking|embedding|aqa|robotics|computer)/i;
  const version = (id) => parseFloat((id.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || '0');
  const candidates = models.filter((m) => /flash/i.test(m.id) && !special.test(m.id));
  const pool = candidates.length ? candidates : models.filter((m) => /flash/i.test(m.id));
  pool.sort((a, b) => version(b.id) - version(a.id) || a.id.length - b.id.length);
  return pool[0]?.id || models[0]?.id || '';
}

// 다음 단계(재료 인식·추천·레시피)에서 쓸 공통 호출. parts에는 글·사진·영상 조각이 들어간다.
// language는 i18n의 aiLanguageName() 값 (D10: AI 답변 언어도 설정을 따른다).
export async function generate({ key, model, parts, system, language, json = false }) {
  const systemText = [system, language && `Always respond in ${language}.`].filter(Boolean).join('\n\n');
  const body = {
    contents: [{ role: 'user', parts }],
    ...(systemText && { systemInstruction: { parts: [{ text: systemText }] } }),
    ...(json && { generationConfig: { responseMimeType: 'application/json' } })
  };
  const res = await call(`/models/${encodeURIComponent(model)}:generateContent`, key, {
    method: 'POST',
    body: JSON.stringify(body)
  });
  return (res.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
}
