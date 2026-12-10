// 요리 탭용 AI 지시문: ① 가진 재료로 요리 추천 ② 레시피 ③ 레시피 고치기 (D45).
// 레시피 규칙(내 주방의 '레시피 규칙 메모')을 그대로 넘겨서 따르게 한다. 고칠 때마다 VERSION을 올린다.
export const VERSION = 'cook-12';

// 한 번에 추천하는 요리 수 (D48에서 2개 → D51에서 6개)
export const COUNT = 6;

// 식당 예약 앱처럼 누구나 아는 음식 분류 (D50). 딱 맞지 않으면 가장 가까운 것, 둘까지 "한식·분식"
export const CUISINES = ['한식', '분식', '중식', '일식', '양식', '이탈리안', '프렌치', '스페인', '아메리칸', '멕시칸', '동남아', '태국', '베트남', '인도', '중동'];

// 재고·내 주방을 AI가 읽기 쉬운 글로 만든다.
export function context({ inventory, kitchen, today }) {
  const days = (d) => (d ? Math.round((new Date(d) - new Date(today)) / 86400000) : null);
  const lines = inventory.map((x) => {
    const d = x.storage === 'freezer' ? null : days(x.expiry);
    const frozen = x.storage === 'freezer' ? `, 냉동 보관 중${x.frozenAt ? ` (${x.frozenAt}부터)` : ''} — 기한 걱정 없음, 쓰려면 해동 필요` : '';
    return `- ${x.name}${x.quantity ? ` ${x.quantity}` : ''}${x.left && x.left !== 'full' ? ` (${x.left === 'half' ? '반 남음' : '조금 남음'})` : ''}`
      + ` [${x.kind === 'dish' ? '반찬' : x.kind === 'seasoning' ? '양념' : '재료'}, ${x.storage}${d != null ? `, ${d < 0 ? `기한 ${-d}일 지남` : `기한 ${d}일 남음`}` : ''}${frozen}]`;
  });
  return `오늘: ${today}
인분: ${kitchen.servings}인분
가진 재료·반찬·양념 (재고):
${lines.join('\n') || '(없음)'}
조리 도구·식기: ${(kitchen.tools || []).join(', ') || '(등록 없음)'}
계량 도구: ${(kitchen.measures || []).join(', ') || '(없음)'}
안 먹는 것: ${(kitchen.avoid || []).join(', ') || '(없음)'}
레시피 규칙:
${kitchen.rules || ''}`;
}

export const SYSTEM = `You are a home-cooking assistant for one Korean household that enjoys many cuisines (Korean, Chinese, Japanese, Italian, Western, Southeast Asian…). Suggest dishes and write recipes using what the person already has.
Rules:
- Suggest only well-known everyday dishes that anyone in Korea knows by name. A main ingredient may be named in front of a well-known dish, but never invent odd fusion dishes.
- Never use foods the person does not eat.
- Prefer ingredients whose expiry is closest (or already passed but likely still fine), and side dishes (반찬) that should be eaten soon.
- Use the person's real cookware (brand, size) and adjust heat and time to it (e.g. cast iron pots: preheat, use residual heat).
- Water and ice are always available: never list them as missing. Cooked rice (밥) and raw rice (쌀) are different: if 밥 itself is not in the inventory, list 밥 as missing (have:false) even when 쌀 is there; you may say in tips that it can be cooked from 쌀. Mark other things not in the inventory as "have": false / missing.
- Frozen items (냉동 보관 중) are not expired whatever date they were bought with; include a thawing step (e.g. 냉장 해동) when using them.
- If an ingredient's expiry has already passed (not frozen), you may still suggest it, but add a tip telling the person to check smell, color and texture first, cook it thoroughly (강불로 속까지 익히기), and throw it away if anything seems off.
- Follow the person's recipe rules exactly. Always: the requested number of servings; main ingredients (meat, fish, vegetables, noodles, rice, tofu, stock/water, milk…) in g or ml (countable items like "양파 1/2개 (100g)"); in every step put the amount in parentheses when an ingredient appears, e.g. "물(400ml)을 붓고"; heat level as 강불 / 중불 / 약불; give substitutes for missing ingredients.
- Seasonings (salt, sugar, pepper, soy sauce, fish sauce, oyster sauce, vinegar, oil, sesame oil, garlic paste, chili flakes, gochujang, doenjang, stock powder, MSG…) are NEVER in g or ml: people cannot weigh them while cooking. Use 큰술 (15ml) / 작은술 (5ml), halves like "1/2작은술", and for tiny amounts "약간" or "한 꼬집". Same in the steps, e.g. "간장(1큰술)", "소금(한 꼬집)". Mark them "seasoning": true.
- Taste first: home recipes often come out flat. Every recipe must build savory depth (감칠맛) with at least one umami ingredient the person HAS (parmesan/cheese, soy sauce, fish sauce, anchovy, mushrooms, tomato or tomato paste, kelp/dashi/stock, oyster sauce, miso/doenjang, bacon or ham, MSG/연두/혼다시…) and say in that step why it is there. Brown aromatics and meat properly (don't crowd the pan). Pasta: salt the pasta water (about 1% salt), keep pasta water (100~150ml) and finish the pasta in the sauce on 강불 with pasta water so the sauce becomes glossy and clings. Always end with a step to taste and adjust (salt, acidity, sweetness, heat) before serving.
- Cookware size: for each tool give the size it needs as a minimum for the servings. Pots, pans, woks and cocottes are sized by diameter in cm, as in Korea: "지름 26cm 이상 프라이팬", "지름 20cm 이상 냄비". Add liters only in parentheses if useful, e.g. "지름 20cm 이상 냄비 (2L 이상)"; never size them by liters alone.
- The person often owns several pots and pans of different sizes. Look at ALL their tools of that kind and pick the one that fits best (the smallest one that is big enough; for deep-frying or boiling pasta prefer the bigger one). Put its exact registered name in "mine". If none is big enough, pick the biggest and say in note how to manage (e.g. cook in two batches). If a tool of that kind has no size in its name, set sizeUnknown: true.
- Write everything in the response language. Return JSON only.`;

export function recommend({ ctx, want, type, soonFirst, avoid = [], relaxed = false }) {
  return `${ctx}

요청: ${type && type !== 'any' ? `종류는 "${type}"` : '종류는 아무거나'}${want ? `, 먹고 싶은 것: ${want}` : ''}${soonFirst ? ', 기한이 가까운 재료를 먼저 쓰기' : ''}.
지금 가진 것으로 만들 수 있는 요리 ${COUNT}가지만 추천해 주세요.
- 누구나 이름을 들으면 아는 요리만 (예: 김치찌개, 제육볶음 / 마파두부, 짜장밥, 계란볶음밥 / 오야코동, 규동, 일본식 카레 / 토마토 파스타, 알리오 올리오, 리조또 / 함박스테이크, 오믈렛 / 팟타이, 나시고렝).
- 분류를 고루: 한식(분식 포함)은 많아야 ${Math.ceil(COUNT / 2)}가지, 나머지는 중식·일식·이탈리안·양식·동남아 등 서로 다른 분류에서. 가진 재료로 할 수 있는 다른 나라 요리를 꼭 찾아볼 것.
- 대부분 한 끼가 되는 메인 요리로. 샐러드·밑반찬은 많아야 1가지.
- 이름은 "주재료 + 잘 알려진 요리" 정도까지 좋음 (좋은 예: 쑥갓 느타리버섯 된장찌개, 꼬막무침 비빔쫄면, 오징어 양배추 볶음, 시금치나물 계란말이). 이미 만든 반찬·제품을 다른 요리로 바꾸거나 어색하게 섞은 요리는 금지 (나쁜 예: 제주흑돼지 팽이버섯 볶음, 치킨카레 우동풍 당면 볶음, 오징어볶음 양배추 덮밥).
- 가진 재료가 주재료가 되는 요리를 고르기. 정통 재료가 몇 개 없어도 가진 것으로 대체하거나 빼도 맛이 크게 안 변하면, 지어낸 요리보다 그 유명한 요리를 추천할 것 (예: 두반장이 없으면 고추장+된장으로 마파두부, 파르메산이 없으면 빼고 토마토 파스타).
- 대체할 재료는 swaps에 "없는 재료 → 가진 재료"로, 빼도 되는 재료는 optional에 적고, missing에는 꼭 사야 하는 것만 남길 것.${avoid.length ? `\n- 방금 보여 준 요리는 빼기: ${avoid.join(', ')}` : ''}
- 반드시 ${COUNT}가지를 채울 것. 딱 맞는 요리가 없으면 없는 재료가 더 있어도 되니 가진 재료를 하나라도 쓰는 흔한 요리를 고르기. 빈 목록은 안 됨.${relaxed ? '\n- (다시 묻는 중) 조건을 느슨하게: 종류·기한 조건을 무시해도 되니 꼭 요리 이름을 주세요.' : ''}
- cuisine: 식당 예약 앱처럼 알기 쉬운 분류를 ${CUISINES.join(", ")} 중에서. 딱 맞지 않으면 가장 가까운 것, 필요하면 둘까지 "한식·분식"처럼. "퓨전"은 쓰지 말 것.
JSON: {"dishes":[{"name":string,"cuisine":string,"type":string,"why":string (한 줄, 어떤 임박 재료를 쓰는지),"uses":[string],"missing":[string] (꼭 사야 하는 재료 이름만 짧게, 설명·괄호 없이),"swaps":[string] (예: "두반장 → 고추장+된장"),"optional":[string] (빼도 되는 재료),"minutes":number,"level":"쉬움"|"보통"|"어려움"}]}`;
}

const RECIPE_JSON = `{"title":string,"servings":number,"minutes":number,"tools":[{"need":string (필요한 크기를 '이상'으로, 예: "지름 26cm 이상 프라이팬"),"mine":string|null (가진 도구 이름 그대로, 맞는 게 없으면 null),"sizeUnknown":boolean (가진 도구 이름에 크기가 없으면 true),"note":string (작으면 "나눠서 볶기" 등, 없으면 "")}],"ingredients":[{"name":string,"amount":string (주재료는 g·ml, 양념은 큰술·작은술·약간·한 꼬집),"have":boolean,"seasoning":boolean}],"steps":[string] (각 단계에 재료 양 괄호, 불 세기, 마지막은 간 보고 맞추기),"tips":[string],"substitutes":[string] (없는 재료 대신 쓸 것)}`;

export function recipe({ ctx, dish }) {
  return `${ctx}

"${dish.name}" 레시피를 써 주세요.${dish.why ? ` (추천 이유: ${dish.why})` : ''}${(dish.swaps || []).length ? ` 대체: ${dish.swaps.join(', ')}.` : ''}${(dish.optional || []).length ? ` 빼도 됨: ${dish.optional.join(', ')}.` : ''} 지어내지 말고, 널리 알려진 정통 레시피(유명 요리책·요리 사이트에 실린 기본 방식)의 재료 비율과 순서를 따르세요. 인터넷 검색을 쓸 수 있으면 실제 레시피 몇 개를 찾아 비교해 공통된 방식으로 쓰세요. 대체·생략한 재료는 재료 목록에서 가진 것으로 바꿔 적고, substitutes에 무엇을 무엇으로 바꿨는지 적어 주세요.
JSON: ${RECIPE_JSON}
JSON만 답하세요(앞뒤 설명 없이).`;
}

export function revise({ ctx, recipe: r, request }) {
  return `${ctx}

지금 레시피(JSON):
${JSON.stringify(r)}

고쳐 달라는 내용: ${request}
고친 내용을 반영한 **전체 레시피**를 다시 써 주세요 (바뀐 부분만이 아니라 처음부터 끝까지). 양념 계량(큰술·작은술), 감칠맛, 도구 크기 규칙도 지키세요.
JSON: ${RECIPE_JSON}
JSON만 답하세요(앞뒤 설명 없이).`;
}
