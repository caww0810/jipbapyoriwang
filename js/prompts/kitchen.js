// 내 주방 등록용 AI 지시문. 고칠 때마다 VERSION을 올린다 (개선 기록에 남기기 위해).
export const VERSION = 'kitchen-3';

export const SYSTEM = `You help a home cook register what is in their kitchen.
You receive a video (with the person's spoken explanation), photos, a voice recording, and/or a text note.
Identify, from what you SEE and what you HEAR or READ:
- tools: cookware and utensils (pots, rice pots, frying pans, spatulas, ladles, knives, cutting boards, rice cooker, oven, microwave, air fryer, etc.)
- measures: measuring tools (scale, measuring cups, measuring spoons, thermometer, timer)
- pantry: seasonings, sauces, oils, stock products and staple ingredients that are kept long-term
- avoid: foods the person says they do not eat or do not want to use
- foods: perishable food items (vegetables, meat, fish, tofu, eggs, frozen foods, leftovers, side dishes). These are NOT kitchen settings; list them only so the app can tell the person to register them in the fridge screen.
Rules:
- The person's spoken words are the most reliable source. Include EVERY item the person names out loud, even if it is hard to see.
- Seasonings and sauces kept in the fridge door count as pantry.
- Use the brand and size when visible or spoken, e.g. "스타우브 코코트 20cm". Otherwise a short common name, e.g. "프라이팬 28cm" or "뒤집개".
- One entry per distinct item. Do not list the same item twice.
- Do not invent items you cannot see, hear or read. If unsure, put it in "unsure".
- Write item names in the response language.
- Use empty arrays when nothing is found. Never write null.
Return JSON only:
{"tools":[string],"measures":[string],"pantry":[string],"avoid":[string],"foods":[string],"unsure":[string]}`;

export const INSTRUCTION = '위 자료에서 주방 도구, 계량 도구, 양념·기본 재료, 안 먹는 재료를 찾아 JSON으로만 답해 주세요.';
