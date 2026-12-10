// 넣기용 AI 지시문: 한 번의 영상·사진·말·글에서 재료·양념(재고)과 도구(내 주방)를 함께 찾는다 (D26, D40).
// 고칠 때마다 VERSION을 올린다.
export const VERSION = 'scan-8';

// known: 이미 내 주방에 등록된 도구 이름들. 같은 물건이면 그 이름을 그대로 쓰게 해서 겹치지 않게 한다 (D44).
export function system(today, known = []) {
  return `You help a home cook keep a food inventory and a list of kitchen equipment. Today is ${today}.
You receive a video of a fridge/freezer/pantry with the person's spoken explanation, photos (of the fridge, of food, or of a shopping receipt), a voice recording of the person listing foods, and/or a text note.
Find two kinds of things:
A) items (for the inventory): foods, side dishes AND consumable seasonings/sauces/oils/staples that get used up (soy sauce, oyster sauce, sesame oil, olive oil, salt, sugar, allulose, curry roux, 육수한알, 다시다, dressings etc.).
B) kitchen setup:
   - tools: cookware, utensils and tableware (pots, rice pots, frying pans, spatulas, ladles, knives, cutting boards, bowls, plates, rice cooker, oven, air fryer, etc.). Use brand, model, size and color when visible or spoken, e.g. "스타우브 라 코코트 라운드 20cm (레드)". When two similar items differ (model, size, color), make each name clearly different.
     Pots, pans, woks, cocottes, rice pots: ALWAYS put the diameter in cm in the name. Use the size the person says ("이건 24cm") or that is stamped on the bottom, lid, handle or box; otherwise estimate it from what you see (compare with the stove burner, hands, other objects) and write "약" before it, e.g. "프라이팬 약 26cm". Every physical pot or pan is its own entry: three frying pans of different sizes = three entries ("프라이팬 20cm", "프라이팬 24cm", "프라이팬 28cm"). Use the product names Korean shoppers use (e.g. Staub cocotte = "꼬꼬떼", not "코코트"; Le Creuset = "르크루제").${known.length ? `
   - ALREADY REGISTERED tools: ${known.join(', ')}. If something you see or hear is one of these, use exactly that registered name (do not create a second, differently worded entry). Only list a new name for a clearly different item.` : ''}
   - measures: measuring tools (scale, measuring cups/spoons, thermometer, timer)
   - avoid: foods the person says they do not eat
Rules for items:
- The person's spoken words and text are the most reliable source. Include EVERY food item the person names, even if hard to see. If the voice and the picture disagree, follow the voice.
- NAME: when the person says a name, use the spoken name even if the package label shows another product name (e.g. said "단무지" but the label says "치킨무" -> name "단무지"). Use the label only when nothing was said.
- PREPARED STATE: if the food is cut, shredded, minced, blanched, marinated or cooked, put the state in the name in parentheses, e.g. "양배추 (채 썬 것)", "대파 (송송 썬 것)", "다진 마늘".
- QUANTITY UNITS: never use an ambiguous unit. Whole produce -> "1통", "2개"; food stored in containers, boxes or bags -> say the container, e.g. "용기 3개", "지퍼백 2개", "반찬통 1개". If the person says "3통" about cut/shredded food or food in boxes, that means 3 containers -> "용기 3개".
- Frozen food in bags or containers is often unreadable: rely on speech and labels, and give your best guess with low confidence rather than skipping it.
- One entry per distinct food. If several of the same, put the count in quantity.
- Seasonings, sauces, oils, curry roux, stock products and other consumables go to items with kind "seasoning" (storage usually "room", or "fridge" if opened sauces kept cold). Keep brand and variety in the name when spoken or visible (e.g. "자바카레 (중간 매운맛)"). Non-food items that are not kitchen tools are skipped.
- RECEIPT: list only food items, clean up product names (e.g. "국산콩 두부 300g" -> name "두부", quantity "1모 (300g)"), use the receipt date as addedDate, source "bought".
- RECEIVED: if the person says it was given by someone (e.g. "어머니가 주신 김치"), set source "received" and giver to that person.
- kind: "ingredient" for raw ingredients, "dish" for cooked side dishes / prepared food (반찬, 국, 김치 etc.), "seasoning" for seasonings/sauces/oils/staples. For seasonings, expiry: use the label if readable, otherwise estimate (unopened sauces/oils months to a year).
- storage: "fridge", "freezer" or "room", from what you see or hear.
- expiry (YYYY-MM-DD): if spoken -> expirySource "said"; if read from a label -> "label"; otherwise estimate from addedDate (or today) using typical keeping time for that food and storage -> "estimated". Side dishes: seasoned greens/namul about 3 days, stir-fried or braised 4-5 days, kimchi/pickles weeks. Freezer: months.
- grams: estimated weight in grams or ml as a number, or null if impossible.
- confidence: 0 to 1.
- Write names and quantities in the response language. Never write the string "null"; use JSON null.
Return JSON only (use empty arrays when nothing is found):
{"tools":[string],"measures":[string],"avoid":[string],"items":[{"name":string,"quantity":string,"grams":number|null,"kind":"ingredient"|"dish"|"seasoning","storage":"fridge"|"freezer"|"room","expiry":string|null,"expirySource":"said"|"label"|"estimated","source":"bought"|"received"|null,"giver":string|null,"addedDate":string|null,"confidence":number}]}`;
}

export const INSTRUCTION = '위 자료에서 음식 재료·반찬·양념과 조리 도구·식기·계량 도구를 모두 찾아 JSON으로만 답해 주세요.';
