// AI 엔진 고르기. 지금은 Gemini만 연결되어 있고, Claude는 다음 단계에서 같은 모양으로 붙인다 (D3).
import { getSetting } from '../store.js';
import { DEFAULT_SETTINGS } from '../defaults.js';
import { aiLanguageName } from '../i18n/index.js';
import { generate, GeminiError } from './gemini.js';
import { fileToPart } from '../media.js';

export { GeminiError as AIError };

// 사진·영상 파일과 글을 함께 보내고, JSON 결과를 받아 객체로 돌려준다.
export async function analyze({ system, instruction, files = [], text = '' }) {
  const s = await getSetting('app', DEFAULT_SETTINGS);
  if (!s.geminiKey) throw new GeminiError('nokey', 'no key');
  const parts = [];
  for (const f of files) parts.push(await fileToPart(f, s.geminiKey));
  if (text) parts.push({ text: `사용자 메모:\n${text}` });
  parts.push({ text: instruction });
  const raw = await generate({
    key: s.geminiKey,
    model: s.geminiModel || 'gemini-2.5-flash',
    parts,
    system,
    language: aiLanguageName(),
    json: true
  });
  try {
    return JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch (_) {
    throw new GeminiError('other', 'AI 답을 읽지 못했어요');
  }
}
