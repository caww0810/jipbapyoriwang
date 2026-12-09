// AI 엔진 고르기. 지금은 Gemini만 연결되어 있고, Claude는 다음 단계에서 같은 모양으로 붙인다 (D3).
import { getSetting } from '../store.js';
import { DEFAULT_SETTINGS } from '../defaults.js';
import { aiLanguageName } from '../i18n/index.js';
import { generate, GeminiError } from './gemini.js';
import { fileToPart } from '../media.js';

export { GeminiError as AIError };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 사진·영상 파일과 글을 함께 보내고, JSON 결과를 받아 객체로 돌려준다.
// Google 쪽이 붐비면(503) 잠시 뒤 다시 하고, 그래도 안 되면 다른 AI 버전으로 넘어간다 (D20).
// onStatus(kind, info) 로 화면에 진행 상황을 알린다.
export async function analyze({ system, instruction, files = [], text = '', onStatus = () => {}, signal }) {
  const s = await getSetting('app', DEFAULT_SETTINGS);
  if (!s.geminiKey) throw new GeminiError('nokey', 'no key');
  const parts = [];
  for (const f of files) {
    if (f.size > 14 * 1048576) onStatus('upload', { pct: 0, mb: Math.round(f.size / 1048576) });
    parts.push(await fileToPart(f, s.geminiKey, onStatus, signal));
  }
  if (text) parts.push({ text: `사용자 메모:\n${text}` });
  parts.push({ text: instruction });

  const models = [...new Set([s.geminiModel, ...(s.geminiFallbacks || []), 'gemini-2.5-flash', 'gemini-2.5-flash-lite'].filter(Boolean))];
  let lastError;
  for (let m = 0; m < models.length; m++) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (signal?.aborted) throw new GeminiError('cancelled', 'cancelled');
        onStatus(m > 0 || attempt > 0 ? 'retry' : 'thinking', { model: models[m], attempt, index: m });
        const raw = await generate({ key: s.geminiKey, model: models[m], parts, system, language: aiLanguageName(), json: true, signal });
        return parseJson(raw);
      } catch (e) {
        lastError = e;
        if (e.kind === 'busy' && attempt === 0) { await wait(4000); continue; }
        if (e.kind === 'busy' || e.kind === 'quota' || e.kind === 'timeout' || (e.kind === 'other' && /not found|not supported/i.test(e.message))) break; // 다음 AI 버전으로
        throw e;
      }
    }
  }
  throw lastError;
}

function parseJson(raw) {
  try {
    return JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch (_) {
    throw new GeminiError('other', 'AI 답을 읽지 못했어요');
  }
}

// AI가 준 목록에서 빈 값, "null", "없음" 같은 것을 걸러 낸다.
export function cleanList(list) {
  return [...new Set((Array.isArray(list) ? list : [])
    .map((x) => (x == null ? '' : String(x).trim()))
    .filter((x) => x && !/^(null|none|undefined|n\/a|없음|-)$/i.test(x)))];
}
